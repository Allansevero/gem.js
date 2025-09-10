// Arquivo: frontend/src/App.jsx (VERSÃO 4)

import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import './App.css';

const socket = io('http://localhost:3000');

function App() {
  const [sessions, setSessions] = useState([]);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [logs, setLogs] = useState([]);
  const [showModal, setShowModal] = useState(false);

  // --- NOVOS ESTADOS ---
  const [activeSession, setActiveSession] = useState(null); // Guarda o ID da sessão ativa
  const [chats, setChats] = useState([]); // Guarda a lista de conversas da sessão ativa

  useEffect(() => {
    socket.on('log', (log) => {
      setLogs((prevLogs) => [...prevLogs, `[${log.sessionId}]: ${log.message}`]);
    });

    socket.on('qr', (data) => {
      setLogs((prevLogs) => [...prevLogs, `[${data.sessionId}]: QR Code pronto.`]);
      setQrCodeUrl(data.qrImageUrl);
      setShowModal(true);
    });

    socket.on('session_ready', (data) => {
      setLogs((prevLogs) => [...prevLogs, `[${data.sessionId}]: Sessão pronta!`]);
      setSessions((prevSessions) => [...prevSessions, { id: data.sessionId, status: 'Connected' }]);
      setShowModal(false);
      setQrCodeUrl('');
    });
    
    // --- NOVO LISTENER ---
    // Escuta pela lista de conversas enviada pelo backend
    socket.on('chats', (data) => {
      // Garante que as conversas recebidas são da sessão ativa no momento
      if (data.sessionId === activeSession) {
        setChats(data.chats);
      }
    });

    return () => {
      socket.off('log');
      socket.off('qr');
      socket.off('session_ready');
      socket.off('chats'); // Limpa o novo listener
    };
  }, [activeSession]); // Adiciona activeSession como dependência para o useEffect

  const handleCreateSession = () => {
    setLogs([]);
    socket.emit('create_session');
  };

  // --- NOVA FUNÇÃO ---
  // Chamada quando um ícone de sessão é clicado
  const handleSessionClick = (sessionId) => {
    console.log(`Sessão clicada: ${sessionId}`);
    setActiveSession(sessionId); // Define a sessão como ativa
    setChats([]); // Limpa as conversas antigas enquanto as novas são carregadas
    socket.emit('get_chats', sessionId); // Pede ao backend a lista de conversas
  };


  return (
    <div className="app-container">
      <div className="sidebar sessions-sidebar">
        {sessions.map((session) => (
          // --- MUDANÇA NO ELEMENTO ---
          // Adiciona o onClick e uma classe 'active' se a sessão estiver selecionada
          <div
            key={session.id}
            className={`session-icon ${session.id === activeSession ? 'active' : ''}`}
            onClick={() => handleSessionClick(session.id)}
          >
            {session.id.substring(8, 12)}
          </div>
        ))}
        <button className="add-session-btn" onClick={handleCreateSession}>+</button>
      </div>

      <div className="sidebar conversations-sidebar">
        <div className="conversation-header">
          <h3>Conversas</h3>
          <button>+</button>
        </div>
        {/* --- MUDANÇA NO ELEMENTO --- */}
        {/* Renderiza a lista de conversas */}
        <div className="conversation-list">
          {chats.map((chat) => (
            <div key={chat.id._serialized} className="conversation-item">
              <div className="conversation-details">
                <span className="conversation-name">{chat.name}</span>
                {/* Futuramente podemos adicionar a última mensagem aqui */}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="chat-window">
        {!activeSession && <div className="welcome-message">Selecione uma sessão para começar</div>}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Escaneie o QR Code</h2>
            {qrCodeUrl ? <img src={qrCodeUrl} alt="QR Code" /> : <p>Aguardando QR Code...</p>}
            <div className="logs-container">
              {logs.map((log, index) => (<p key={index}>{log}</p>))}
            </div>
            <button onClick={() => setShowModal(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;