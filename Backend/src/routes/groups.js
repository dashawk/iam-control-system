const express = require('express')
const {
  getAllGroups,
  getGroupById,
  createGroup,
  updateGroup,
  deleteGroup,
  assignUsersToGroup
} = require('../controllers/groupController')
const { assignRolesToGroup } = require('../controllers/roleController')
const {
  validateCreateGroup,
  validateUpdateGroup,
  validateAssignUserToGroup,
  validateAssignRoleToGroup,
  validateId,
  validatePagination
} = require('../middleware/validation')
const { authenticateToken } = require('../middleware/auth')

const router = express.Router()

// All group routes require authentication
router.use(authenticateToken)

// GET /api/groups - Get all groups with pagination
router.get('/', validatePagination, getAllGroups)

// GET /api/groups/:id - Get group by ID
router.get('/:id', validateId, getGroupById)

// POST /api/groups - Create new group
router.post('/', validateCreateGroup, createGroup)

// PUT /api/groups/:id - Update group
router.put('/:id', validateId, validateUpdateGroup, updateGroup)

// DELETE /api/groups/:id - Delete group (soft delete)
router.delete('/:id', validateId, deleteGroup)

// POST /api/groups/:id/users - Assign users to group
router.post('/:id/users', validateId, validateAssignUserToGroup, assignUsersToGroup)

// POST /api/groups/:id/roles - Assign roles to group
router.post('/:id/roles', validateId, validateAssignRoleToGroup, assignRolesToGroup)

module.exports = router
