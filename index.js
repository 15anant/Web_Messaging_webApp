const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose'); // Import mongoose
const path = require('path');
const Message = require('./models/Message'); // Import the Message model

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});

// MongoDB connection string 
const mongoURI = 'mongodb://localhost:27017';

// Connect to MongoDB
mongoose
    .connect(mongoURI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('Connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

// Serve static HTML files if needed
// app.use(express.static(path.join(__dirname, 'public')));

const users = {};

// Function to filter messages for profanity
const filterMessage = (message) => {
    const badWords = ['fuck', 'bitch', 'wanker', 'fucker', 'motherfucker', 'cunt',  'dick', 'shit', 'whore', 'sisterfucker', 'slut', 'asshole', 'sucker', 'ass', 'cock', 'pussy', 'bloody', 'blowjob', 'nigga', 'nigger', 'bullshit', 'prick', 'bastard', 'dick head', 'son of a bitch', 'dumbass'];
    const regex = new RegExp(`\\b(${badWords.join('|')})\\b`, 'gi');
    return message.replace(regex, (match) => '*'.repeat(match.length));
};

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Handle a new user joining the chat
    socket.on('new-user-joined', async (name) => {
        console.log('New User', name);
        users[socket.id] = name;

        // Fetch all previous messages from MongoDB
        try {
            const messages = await Message.find().sort({ timestamp: 1 }); // Sorted by timestamp
            socket.emit('message-history', messages); // Send the message history to the new user
        } catch (err) {
            console.error('Error fetching messages:', err);
        }

        // Notify others about the new user
        socket.broadcast.emit('user-joined', name); // Notify other clients
    });

    // Handle sending a message
    socket.on('send', async (message) => {
        const filteredMessage = filterMessage(message); // Apply profanity filter

        // Save the message to MongoDB
        const newMessage = new Message({
            name: users[socket.id], // User's name
            message: filteredMessage, // Filtered message
        });

        try {
            await newMessage.save(); // Save the message in the database
            console.log('Message saved to database:', newMessage);
        } catch (err) {
            console.error('Error saving message:', err);
        }

        // Broadcast the message to all clients
        io.emit('receive', {
            message: filteredMessage,
            name: users[socket.id],
        });
    });

    // Handle disconnecting users
    socket.on('disconnect', () => {
        const userName = users[socket.id];
        console.log(`${userName} has disconnected`); // Log disconnection

        if (userName) {
            console.log(`Broadcasting: ${userName} left the chat`);
            socket.broadcast.emit('left', userName); // Notify others about the user leaving
            delete users[socket.id]; // Remove the user from the list
        }
    });
});

// Start the server
server.listen(8000, () => {
    console.log('Server is running on port 8000');
});
