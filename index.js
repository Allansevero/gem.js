// Arquivo: backend/index.js (VERSÃO 4)

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

const port = 3000;
const sessions = new Map();

const createWhatsappSession = (sessionId, socket) => {
    socket.emit('log', { sessionId, message: 'Iniciando nova sessão... Isso pode levar um momento.' });

    console.log(`Criando sessão: ${sessionId}`);
    const client = new Client({
        authStrategy: new LocalAuth({ clientId: sessionId }),
        puppeteer: { 
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', async (qr) => {
        console.log(`QR para ${sessionId}:`, qr);
        const qrImageUrl = await qrcode.toDataURL(qr);
        socket.emit('qr', { sessionId, qrImageUrl });
        socket.emit('log', { sessionId, message: `QR Code recebido. Escaneie para conectar.` });
    });

    client.on('ready', () => {
        console.log(`${sessionId} está pronto!`);
        socket.emit('session_ready', { sessionId, message: 'Cliente está pronto!' });
        socket.emit('log', { sessionId, message: `${sessionId} conectado com sucesso!` });
        sessions.set(sessionId, client);
    });

    client.on('auth_failure', (msg) => {
        console.error(`${sessionId} falhou na autenticação`, msg);
        socket.emit('auth_failure', { sessionId, message: `Falha na autenticação: ${msg}` });
    });

    client.on('disconnected', (reason) => {
        console.log(`${sessionId} foi desconectado`, reason);
        sessions.delete(sessionId);
        client.destroy();
        socket.emit('disconnected', { sessionId, message: `Cliente desconectado: ${reason}` });
    });

    client.initialize();
};

io.on('connection', (socket) => {
    console.log('Um usuário conectou via React.');

    socket.on('create_session', () => {
        const sessionId = `session-${Date.now()}`;
        createWhatsappSession(sessionId, socket);
    });

    // --- IMPLEMENTAÇÃO DA LÓGICA ---
    socket.on('get_chats', async (sessionId) => {
        console.log(`Buscando conversas para a sessão: ${sessionId}`);
        const client = sessions.get(sessionId);
        
        if (client) {
            try {
                const chats = await client.getChats();
                console.log(`Encontradas ${chats.length} conversas.`);
                socket.emit('chats', { sessionId, chats });
            } catch (error) {
                console.error(`Erro ao buscar conversas para ${sessionId}:`, error);
                socket.emit('log', { sessionId, message: `Erro ao buscar conversas.` });
            }
        } else {
            console.log(`Sessão ${sessionId} não encontrada.`);
            socket.emit('log', { sessionId, message: 'Sessão não encontrada ou não está pronta.' });
        }
    });
});


server.listen(port, () => {
  console.log(`Servidor backend rodando em http://localhost:${port}`);
});