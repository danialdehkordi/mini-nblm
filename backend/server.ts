
import express, { Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import pdf from 'pdf-parse';
import dotenv from 'dotenv';

import { Document } from 'langchain/document';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { ChatVertexAI } from '@langchain/google-vertexai';
import { GoogleVertexAIEmbeddings } from '@langchain/google-vertexai/embeddings';
import { VertexAIVectorStore } from "@langchain/community/vectorstores/googlevertexai";
import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from '@langchain/core/prompts';
import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { createStuffDocumentsChain } from "langchain/chains/combine_documents";
import { createHistoryAwareRetriever } from "langchain/chains/history_aware_retriever";
import { createRetrievalChain } from "langchain/chains/retrieval";

dotenv.config();

const app = express();
const port = 3001;

// --- Middlewares ---
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

// --- Vertex AI and LangChain Setup ---

if (!process.env.PROJECT_ID || !process.env.INDEX_ID || !process.env.ENDPOINT_ID) {
  console.error("Missing required environment variables: PROJECT_ID, INDEX_ID, ENDPOINT_ID");
  process.exit(1);
}

const embeddings = new GoogleVertexAIEmbeddings();

const vectorStore = new VertexAIVectorStore({
    project: process.env.PROJECT_ID,
    location: "us-central1", // Or your region
    apiEndpoint: process.env.ENDPOINT_ID,
    instanceId: process.env.INDEX_ID
});

const model = new ChatVertexAI({
  model: 'gemini-1.5-flash-001',
  streaming: true,
});

const retriever = vectorStore.asRetriever();

// --- API Endpoints ---

app.post('/api/upload', upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).send('No file uploaded.');
  }

  try {
    console.log('Processing uploaded PDF...');
    const pdfData = await pdf(req.file.buffer);

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 100,
    });

    const docs = await splitter.createDocuments([pdfData.text]);
    
    console.log(`Adding ${docs.length} document chunks to Vertex AI Vector Search...`);
    await vectorStore.addDocuments(docs);
    console.log('Document successfully ingested.');

    res.status(200).json({ message: 'File uploaded and ingested successfully!' });
  } catch (error) {
    console.error('Error processing upload:', error);
    res.status(500).send('Error processing file.');
  }
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const { query, history } = req.body;

  if (!query) {
    return res.status(400).send('Query is required.');
  }

  try {
    const historyAwarePrompt = ChatPromptTemplate.fromMessages([
      new MessagesPlaceholder("chat_history"),
      ["user", "{input}"],
      [
        "user",
        "Given the above conversation, generate a search query to look up in order to get information relevant to the conversation",
      ],
    ]);

    const historyAwareRetrieverChain = await createHistoryAwareRetriever({
      llm: model,
      retriever,
      rephrasePrompt: historyAwarePrompt,
    });

    const historyAwareRetrievalPrompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        `Answer the user's questions based on the below context:

{context}`,
      ],
      new MessagesPlaceholder("chat_history"),
      ["user", "{input}"],
    ]);

    const historyAwareCombineDocsChain = await createStuffDocumentsChain({
      llm: model,
      prompt: historyAwareRetrievalPrompt,
    });
    
    const conversationalRetrievalChain = await createRetrievalChain({
      retriever: historyAwareRetrieverChain,
      combineDocsChain: historyAwareCombineDocsChain,
    });

    const chat_history = (history || []).map((msg: [string, string]) => 
        msg[0] ? new HumanMessage(msg[0]) : new AIMessage(msg[1])
    );

    const stream = await conversationalRetrievalChain.stream({
        input: query,
        chat_history: chat_history,
    });

    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Transfer-Encoding': 'chunked',
    });

    for await (const chunk of stream) {
        if (chunk.answer) {
            res.write(chunk.answer);
        }
    }
    res.end();

  } catch (error) {
    console.error('Error during chat:', error);
    res.status(500).send('Error during chat processing.');
  }
});


// --- Server Start ---
app.listen(port, () => {
  console.log(`Backend server listening on http://localhost:${port}`);
});
