// Load environment variables from .env file (for MONGO_URI, PORT)
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); // For handling Cross-Origin Resource Sharing
const path = require('path'); // Node.js built-in module for path manipulation

const app = express();
const PORT = process.env.PORT || 3000; // Use port from .env or default to 3000

// --- Middleware ---
// 1. Parse JSON requests (for POST/PUT requests)
app.use(express.json());

// 2. Enable CORS for all routes (important for development when frontend and backend are on different ports)
app.use(cors());

// --- Serve Static Frontend Files ---
// This middleware tells Express to serve files from the 'Frontend' directory.
// The 'Frontend' directory should be located in the same directory as your app.js file.
app.use(express.static(path.join(__dirname, 'Frontend')));

// For any GET request that doesn't match a static file or an API route,
// serve the frontend's index.html. This is crucial for client-side routing
// (e.g., refreshing an Angular route like /employees/details will still load the app).
// FIX: Changed '*' to '/*'
app.get('/*', (req, res) => { // <--- FIXED THIS LINE
    // IMPORTANT: This condition ensures that requests starting with '/api' are
    // handled by the API routes defined below, not by serving index.html.
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, 'Frontend', 'index.html'));
    }
});


// --- Database Connection ---
const mongoURI = process.env.MONGO_URI; // Get connection string from .env

mongoose.connect(mongoURI)
    .then(() => console.log('MongoDB Atlas Connected!'))
    .catch(err => console.error('MongoDB connection error:', err));


// --- Mongoose Schema and Model for Employee ---
// Define the structure for an Employee document in MongoDB
const employeeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address']
    },
    position: {
        type: String,
        required: true,
        trim: true
    },
    salary: {
        type: Number,
        required: true,
        min: 0
    },
    employeeId: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    hireDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Create the Mongoose Model from the schema
const Employee = mongoose.model('Employee', employeeSchema);


// --- API Routes ---

// GET: Retrieve all employee information
app.get('/api/employees', async (req, res) => {
    try {
        const employees = await Employee.find();
        res.status(200).json(employees);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// GET: Retrieve a single employee information by ID
app.get('/api/employees/:id', async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id);
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }
        res.status(200).json(employee);
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid Employee ID format' });
        }
        res.status(500).json({ message: err.message });
    }
});

// POST: Add a new employee to the database
app.post('/api/employees', async (req, res) => {
    const employee = new Employee({
        name: req.body.name,
        email: req.body.email,
        position: req.body.position,
        salary: req.body.salary,
        employeeId: req.body.employeeId,
        hireDate: req.body.hireDate
    });

    try {
        const newEmployee = await employee.save();
        res.status(201).json(newEmployee);
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({ message: err.message });
        }
        if (err.code === 11000) {
            return res.status(409).json({ message: 'Duplicate key error: An employee with this email or employee ID already exists.' });
        }
        res.status(500).json({ message: err.message });
    }
});

// PUT: Update information of an existing employee by ID
app.put('/api/employees/:id', async (req, res) => {
    try {
        const updatedEmployee = await Employee.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!updatedEmployee) {
            return res.status(404).json({ message: 'Employee not found' });
        }
        res.status(200).json(updatedEmployee);
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid Employee ID format' });
        }
        if (err.name === 'ValidationError') {
            return res.status(400).json({ message: err.message });
        }
        if (err.code === 11000) {
            return res.status(409).json({ message: 'Duplicate key error: An employee with this email or employee ID already exists.' });
        }
        res.status(500).json({ message: err.message });
    }
});

// DELETE: Delete a single employee from the database by ID
app.delete('/api/employees/:id', async (req, res) => {
    try {
        const deletedEmployee = await Employee.findByIdAndDelete(req.params.id);

        if (!deletedEmployee) {
            return res.status(404).json({ message: 'Employee not found' });
        }
        res.status(200).json({ message: 'Employee deleted successfully' });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({ message: 'Invalid Employee ID format' });
        }
        res.status(500).json({ message: err.message });
    }
});


// --- Server Start ---
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Frontend served from: http://localhost:${PORT}`);
    console.log(`API Endpoints available at: http://localhost:${PORT}/api/employees`);
    console.log(`--- API Documentation ---`);
    console.log(`GET    /api/employees       - Get all employees`);
    console.log(`GET    /api/employees/:id   - Get employee by ID`);
    console.log(`POST   /api/employees       - Add a new employee (body: {name, email, position, salary, employeeId})`);
    console.log(`PUT    /api/employees/:id   - Update an employee by ID (body: {name?, email?, position?, salary?, employeeId?})`);
    console.log(`DELETE /api/employees/:id   - Delete an employee by ID`);
});