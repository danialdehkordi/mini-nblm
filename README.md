# Mini NotebookLM

This is a full-stack RAG (Retrieval-Augmented Generation) application that acts as a "Mini NotebookLM" prototype. It uses LangChain.js with Google Cloud Vertex AI Vector Search to allow you to chat with your PDF documents.

The application is built with a React/Tailwind CSS frontend and a Node.js/Express backend, both written in TypeScript.

## Features

-   **Dark Glassmorphism UI**: A modern, visually appealing interface.
-   **PDF Upload**: Drag and drop a PDF to add it as a source.
-   **Chat Interface**: Ask questions about the content of your uploaded documents.
-   **Streaming Responses**: Get real-time answers from the backend.
-   **Powered by Google Cloud**: Utilizes Vertex AI for embeddings, chat, and vector storage.

## Prerequisites

-   Node.js and npm installed.
-   A Google Cloud Platform (GCP) project.
-   `gcloud` CLI installed and authenticated (`gcloud auth application-default login`).
-   A Vertex AI Vector Search Index and a public Endpoint created.

## Backend Setup

The backend is an Express server that handles PDF processing, embedding generation, and the RAG chain.

### 1. Environment Variables

Before starting the server, you must set up your environment variables. Create a `.env` file in the `backend/` directory:

```bash
touch backend/.env
```

Add the following variables to the `.env` file, replacing the placeholder values with your actual GCP and Vertex AI details:

```env
# Your Google Cloud Project ID
PROJECT_ID="your-gcp-project-id"

# The ID of your Vertex AI Vector Search Index
INDEX_ID="your-vector-search-index-id"

# The ID of the public Endpoint for your Vector Search Index
ENDPOINT_ID="your-vector-search-endpoint-id"
```

### 2. Installation

Navigate to the backend directory and install the dependencies:

```bash
cd backend
npm install
```

### 3. Running the Server

To start the server in development mode (with auto-reloading via nodemon):

```bash
npm run dev
```

The backend server will start on `http://localhost:3001`.

## Frontend Setup

The frontend is a React application styled with Tailwind CSS.

### 1. Installation

Navigate to the frontend directory and install the dependencies:

```bash
cd ../frontend
npm install
```

### 2. Running the Client

To start the React development server:

```bash
npm start
```

The application will open in your browser at `http://localhost:3000`.

## How to Use

1.  Make sure both the backend and frontend servers are running.
2.  Open your browser to `http://localhost:3000`.
3.  Drag and drop a PDF file into the sidebar on the left.
4.  Wait for the "Ingesting Document..." process to complete.
5.  Once ingested, a message will appear in the chat.
6.  You can now ask questions about the document in the chat input field at the bottom.
