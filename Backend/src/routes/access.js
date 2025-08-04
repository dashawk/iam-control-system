const express = require('express');
const { getMyPermissions, simulateUserAction } = require('../controllers/accessController');
const { validateSimulateAction } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All access control routes require authentication
router.use(authenticateToken);

// GET /api/me/permissions - Get current user's inherited permissions
router.get('/me/permissions', getMyPermissions);

// POST /api/simulate-action - Test user's ability to perform an action
router.post('/simulate-action', validateSimulateAction, simulateUserAction);

module.exports = router;
