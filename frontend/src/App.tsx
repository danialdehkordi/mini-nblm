import React, { useState, useCallback, useRef, useEffect } from 'react';

// --- Type Definitions ---
type Message = {
  id: string;
  text: string;
  sender: 'user' | 'bot';
};

type ChatHistoryItem = [string, string]; // [human_message, ai_message]

// --- Helper Functions & Constants ---
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:3001/api';

const convertMessagesToHistory = (messages: Message[]): ChatHistoryItem[] => {
  const history: ChatHistoryItem[] = [];
  for (let i = 0; i < messages.length - 1; i += 2) {
    if (messages[i].sender === 'user' && messages[i + 1]?.sender === 'bot') {
      history.push([messages[i].text, messages[i + 1].text]);
    }
  }
  return history;
};


// --- UI Components ---

const UploadIcon = () => (
    <svg className="w-12 h-12 mb-4 text-gray-400" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
    </svg>
);

const UserMessage = ({ text }: { text: string }) => (
  <div className="flex justify-end mb-4">
    <div className="glassmorphism max-w-xl px-4 py-3 rounded-l-xl rounded-br-xl">
      <p className="text-gray-100">{text}</p>
    </div>
  </div>
);

const BotMessage = ({ text }: { text: string }) => (
  <div className="flex justify-start mb-4">
    <div className="glassmorphism max-w-xl px-4 py-3 rounded-r-xl rounded-bl-xl bg-black/30">
       <p className="text-gray-200" dangerouslySetInnerHTML={{ __html: text.replace(/
/g, '<br />') }} />
    </div>
  </div>
);

const Loader = () => (
    <div className="flex items-center justify-center p-5 glassmorphism">
        <div className="flex space-x-2">
            <div className="w-3 h-3 bg-gray-300 rounded-full animate-pulse-fast"></div>
            <div className="w-3 h-3 bg-gray-300 rounded-full animate-pulse-fast" style={{animationDelay: '0.2s'}}></div>
            <div className="w-3 h-3 bg-gray-300 rounded-full animate-pulse-fast" style={{animationDelay: '0.4s'}}></div>
        </div>
    </div>
);

// --- Main App Component ---

function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatContainerRef.current?.scrollTo(0, chatContainerRef.current.scrollHeight);
  }, [messages]);

  const handleFileDrop = useCallback(async (file: File) => {
    if (file.type !== 'application/pdf') {
      setError('Only PDF files are accepted.');
      return;
    }
    setError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('File upload failed.');
      }
      
      const result = await response.json();

      setMessages(prev => [...prev, {id: Date.now().toString(), text: `Source added: **${file.name}**. You can now ask questions about its content.`, sender: 'bot'}]);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred during upload.');
    } finally {
      setIsUploading(false);
    }
  }, []);

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => e.preventDefault();
  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileDrop(e.dataTransfer.files[0]);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading || isUploading) return;

    const userMessage: Message = { id: Date.now().toString(), text: input, sender: 'user' };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setError(null);

    const botMessageId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: botMessageId, text: '', sender: 'bot' }]);


    try {
      const chatHistory = convertMessagesToHistory(messages);
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: input, history: chatHistory }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Failed to get a response from the server.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        streamedText += decoder.decode(value, { stream: true });
        setMessages(prev => prev.map(msg => 
            msg.id === botMessageId ? { ...msg, text: streamedText } : msg
        ));
      }

    } catch (err) {
       const errorText = err instanceof Error ? err.message : 'An unknown error occurred.';
       setMessages(prev => prev.map(msg => 
            msg.id === botMessageId ? { ...msg, text: `Error: ${errorText}` } : msg
        ));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full text-gray-100">
      {/* Sidebar */}
      <aside className="w-1/4 max-w-sm p-4">
        <div className="h-full p-4 glassmorphism flex flex-col">
          <h1 className="text-2xl font-bold border-b border-white/10 pb-4 mb-4">Mini NotebookLM</h1>
          <div
            onDragOver={onDragOver}
            onDrop={onDrop}
            className="flex flex-col items-center justify-center flex-grow p-6 border-2 border-dashed border-gray-500 rounded-lg text-center cursor-pointer hover:border-gray-400 hover:bg-black/10 transition-colors"
          >
            {isUploading ? (
                <>
                    <Loader />
                    <p className="mt-4 text-sm font-semibold text-gray-300">Ingesting Document...</p>
                    <p className="text-xs text-gray-400">This may take a moment.</p>
                </>
            ) : (
                <>
                    <UploadIcon />
                    <p className="mb-2 text-sm text-gray-300"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                    <p className="text-xs text-gray-400">PDF only</p>
                    <input type="file" className="hidden" onChange={(e) => e.target.files && handleFileDrop(e.target.files[0])} accept=".pdf" />
                </>
            )}
          </div>
          {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col p-4 pl-0 h-screen">
        <div className="flex-1 flex flex-col glassmorphism overflow-hidden">
          <div ref={chatContainerRef} className="flex-1 p-6 overflow-y-auto">
            {messages.length === 0 && (
                 <div className="flex h-full items-center justify-center">
                    <div className="text-center">
                        <h2 className="text-2xl font-semibold text-gray-400">Welcome to Mini NotebookLM</h2>
                        <p className="text-gray-500">Upload a PDF to get started.</p>
                    </div>
                </div>
            )}
            {messages.map((message) =>
              message.sender === 'user'
                ? <UserMessage key={message.id} text={message.text} />
                : <BotMessage key={message.id} text={message.text} />
            )}
            {isLoading && messages[messages.length-1]?.sender === 'user' && (
                <div className="flex justify-start mb-4">
                     <Loader />
                </div>
            )}
          </div>

          {/* Chat Input */}
          <div className="p-4 border-t border-white/10">
            <div className="relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask a question about your document..."
                className="w-full bg-black/30 text-gray-200 placeholder-gray-500 rounded-lg py-3 pl-4 pr-12 border-none focus:ring-2 focus:ring-blue-500/50 transition-shadow"
                disabled={isUploading || messages.length === 0}
              />
              <button 
                onClick={handleSendMessage} 
                className="absolute inset-y-0 right-0 flex items-center justify-center w-12 text-gray-400 hover:text-white disabled:text-gray-600 disabled:cursor-not-allowed"
                disabled={!input.trim() || isLoading || isUploading}
                >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
