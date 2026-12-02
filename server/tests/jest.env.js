process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/careertrack_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'careertrack-test-secret-minimum-32-chars-ok';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

