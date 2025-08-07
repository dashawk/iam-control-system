import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../hooks/useAuth'
import { apiService } from '../services/api'

import Modal from '../components/Modal'
import LoadingSpinner from '../components/LoadingSpinner'

const Permissions: React.FC = () => {
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [modules, setModules] = useState<Module[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false)
  const [editingPermission, setEditingPermission] = useState<Permission | null>(null)
  const [selectedPermission, setSelectedPermission] = useState<Permission | null>(null)
  const [formData, setFormData] = useState<CreatePermissionRequest>({
    action: '',
    moduleId: ''
  })
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [successMessage, setSuccessMessage] = useState('')

  const { hasPermission } = useAuth()

  const canCreate = hasPermission('Permissions', 'create')
  const canUpdate = hasPermission('Permissions', 'update')
  const canDelete = hasPermission('Permissions', 'delete')

  // Constants
  const commonActions = ['create', 'read', 'update', 'delete']
  const SUCCESS_MESSAGE_TIMEOUT = 5000
  const MAX_ROLE_AVATARS_DISPLAY = 3

  // Centralized error handling function
  const handleApiError = useCallback((err: unknown, defaultMessage: string): string => {
    if (err instanceof Error && 'response' in err) {
      const axiosError = err as { response?: { data?: { message?: string; error?: string } } }
      return axiosError.response?.data?.message || axiosError.response?.data?.error || defaultMessage
    }
    return err instanceof Error ? err.message : defaultMessage
  }, [])

  const fetchPermissions = useCallback(async () => {
    try {
      setLoading(true)
      setError('') // Clear previous errors
      const response = await apiService.getPermissions()

      if (response.success && response.data && response.data.permissions) {
        setPermissions(response.data.permissions)
      } else {
        setError(response.message || 'Failed to load permissions. Please try again.')
      }
    } catch (err: unknown) {
      setError(handleApiError(err, 'Unable to load permissions. Please check your connection and try again.'))
    } finally {
      setLoading(false)
    }
  }, [handleApiError])

  const fetchModules = useCallback(async () => {
    try {
      const response = await apiService.getModules()
      if (response.success && response.data) {
        // Handle the nested structure: response.data.modules
        const responseData = response.data as Module[] | { modules: Module[] }
        const modulesData = Array.isArray(responseData) ? responseData : responseData.modules || []
        setModules(Array.isArray(modulesData) ? modulesData : [])
      } else {
        console.warn('Failed to fetch modules:', response.message)
      }
    } catch (err: unknown) {
      console.error('Failed to fetch modules:', handleApiError(err, 'Failed to fetch modules'))
    }
  }, [handleApiError])

  const fetchRoles = useCallback(async () => {
    try {
      const response = await apiService.getRoles()
      if (response.success && response.data) {
        // Handle the nested structure: response.data.roles
        const responseData = response.data as Role[] | { roles: Role[] }
        const rolesData = Array.isArray(responseData) ? responseData : responseData.roles || []
        setRoles(Array.isArray(rolesData) ? rolesData : [])
      } else {
        console.warn('Failed to fetch roles:', response.message)
      }
    } catch (err: unknown) {
      console.error('Failed to fetch roles:', handleApiError(err, 'Failed to fetch roles'))
    }
  }, [handleApiError])

  useEffect(() => {
    fetchPermissions()
    fetchModules()
    fetchRoles()
  }, [fetchPermissions, fetchModules, fetchRoles])

  // Auto-dismiss success messages
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('')
      }, SUCCESS_MESSAGE_TIMEOUT)
      return () => clearTimeout(timer)
    }
  }, [successMessage, SUCCESS_MESSAGE_TIMEOUT])

  const handleOpenModal = (permission?: Permission) => {
    if (permission) {
      setEditingPermission(permission)
      setFormData({
        action: permission.action || '',
        moduleId: permission.module?.id || ''
      })
    } else {
      setEditingPermission(null)
      setFormData({
        action: '',
        moduleId: ''
      })
    }
    setFormErrors({})
    setError('') // Clear any existing errors
    setSuccessMessage('') // Clear any existing success messages
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingPermission(null)
    setFormData({
      action: '',
      moduleId: ''
    })
    setFormErrors({})
    setError('') // Clear any modal-specific errors
  }

  const handleOpenRoleModal = (permission: Permission) => {
    setSelectedPermission(permission)
    // Pre-select roles that already have this permission
    const permissionRoleIds = permission.rolePermissions?.map((role: RolePermission) => role.role.id) || []
    setSelectedRoleIds(permissionRoleIds)
    setIsRoleModalOpen(true)
  }

  const handleCloseRoleModal = () => {
    setIsRoleModalOpen(false)
    setSelectedPermission(null)
    setSelectedRoleIds([])
    setError('') // Clear any modal-specific errors
  }

  const validateForm = (): boolean => {
    const errors: FormErrors = {}

    if (!formData.action.trim()) {
      errors.action = 'Action is required'
    } else if (!commonActions.includes(formData.action.toLowerCase())) {
      errors.action = 'Please select a valid action from the dropdown'
    }

    if (!formData.moduleId) {
      errors.moduleId = 'Module is required'
    } else if (!modules.find(m => m.id === formData.moduleId)) {
      errors.moduleId = 'Please select a valid module from the dropdown'
    }

    // Check for duplicate permission (only for create, not edit)
    if (!editingPermission) {
      const duplicatePermission = permissions.find(
        p => p.action.toLowerCase() === formData.action.toLowerCase() && p.module?.id === formData.moduleId
      )
      if (duplicatePermission) {
        errors.action = 'This permission already exists for the selected module'
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))

    // Clear error when user starts typing
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: ''
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setIsSubmitting(true)
    setError('') // Clear previous errors

    try {
      let response
      if (editingPermission) {
        // Update permission
        response = await apiService.updatePermission(editingPermission.id, formData)
        if (response.success) {
          await fetchPermissions()
          setSuccessMessage('Permission updated successfully!')
          handleCloseModal()
        } else {
          setError(response.message || 'Failed to update permission. Please check your input and try again.')
        }
      } else {
        // Create permission
        response = await apiService.createPermission(formData)
        if (response.success) {
          await fetchPermissions()
          setSuccessMessage('Permission created successfully!')
          handleCloseModal()
        } else {
          setError(response.message || 'Failed to create permission. This permission may already exist.')
        }
      }
    } catch (err: unknown) {
      const action = editingPermission ? 'update' : 'create'
      setError(handleApiError(err, `Unable to ${action} permission. Please try again.`))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (permission: Permission) => {
    const permissionName = `"${permission.action}" on "${permission.module?.name}"`
    if (
      !window.confirm(`Are you sure you want to delete permission ${permissionName}? This action cannot be undone.`)
    ) {
      return
    }

    try {
      setError('') // Clear previous errors
      const response = await apiService.deletePermission(permission.id)
      if (response.success) {
        await fetchPermissions()
        setSuccessMessage(`Permission ${permissionName} deleted successfully!`)
      } else {
        setError(response.message || `Failed to delete permission ${permissionName}. Please try again.`)
      }
    } catch (err: unknown) {
      setError(handleApiError(err, `Unable to delete permission ${permissionName}. Please try again.`))
    }
  }

  const handleRoleSelection = useCallback((roleId: string) => {
    setSelectedRoleIds(prev => (prev.includes(roleId) ? prev.filter(id => id !== roleId) : [...prev, roleId]))
  }, [])

  const handleAssignPermissionsToRoles = async () => {
    if (!selectedPermission) return

    setIsSubmitting(true)
    setError('') // Clear previous errors

    try {
      // Get current role assignments
      const currentRoleIds = selectedPermission.rolePermissions?.map((r: RolePermission) => r.role.id) || []
      const rolesToAdd = selectedRoleIds.filter(id => !currentRoleIds.includes(id))
      const rolesToRemove = currentRoleIds.filter(id => !selectedRoleIds.includes(id))

      // Add permission to new roles
      for (const roleId of rolesToAdd) {
        await apiService.assignPermissionsToRole(roleId, {
          permissionIds: [selectedPermission.id]
        })
      }

      // Remove permission from unselected roles
      for (const roleId of rolesToRemove) {
        await apiService.removePermissionFromRole(roleId, selectedPermission.id)
      }

      await fetchPermissions()
      setSuccessMessage('Role assignments updated successfully!')
      handleCloseRoleModal()
    } catch (err: unknown) {
      setError(handleApiError(err, 'Unable to update role assignments. Some changes may not have been saved.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Permissions Management</h1>
        {canCreate && (
          <button
            onClick={() => handleOpenModal()}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Add Permission
          </button>
        )}
      </div>

      {/* Success message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-md p-4">
          <div className="text-sm text-green-700">{successMessage}</div>
          <button onClick={() => setSuccessMessage('')} className="mt-2 text-sm text-green-600 hover:text-green-800">
            Dismiss
          </button>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="text-sm text-red-700">{error}</div>
          <button onClick={() => setError('')} className="mt-2 text-sm text-red-600 hover:text-red-800">
            Dismiss
          </button>
        </div>
      )}

      {/* Permissions table */}
      <div className="bg-white shadow-md rounded-lg p-0">
        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Action
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Module
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Roles
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {Array.isArray(permissions) &&
                permissions.map((permission: Permission) => (
                  <tr key={permission.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-orange-600 rounded-full flex items-center justify-center mr-3">
                          <span className="text-white text-sm font-medium">{permission.action[0].toUpperCase()}</span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900 capitalize">{permission.action}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex items-center">
                        <div className="w-6 h-6 bg-green-600 rounded-full flex items-center justify-center mr-2">
                          <span className="text-white text-xs font-medium">
                            {permission.module?.name[0].toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm text-gray-900">{permission.module?.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-900">{permission.rolePermissions?.length || 0} roles</span>
                        {permission.rolePermissions && permission.rolePermissions.length > 0 && (
                          <div className="flex -space-x-1">
                            {permission.rolePermissions
                              .slice(0, MAX_ROLE_AVATARS_DISPLAY)
                              .map((role: RolePermission) => (
                                <div
                                  key={role.role.id}
                                  className="w-6 h-6 bg-indigo-500 rounded-full flex items-center justify-center border-2 border-white"
                                  title={role.role.name}
                                >
                                  <span className="text-white text-xs font-medium">
                                    {role.role.name[0].toUpperCase()}
                                  </span>
                                </div>
                              ))}
                            {permission.rolePermissions.length > MAX_ROLE_AVATARS_DISPLAY && (
                              <div className="w-6 h-6 bg-gray-500 rounded-full flex items-center justify-center border-2 border-white">
                                <span className="text-white text-xs font-medium">
                                  +{permission.rolePermissions.length - MAX_ROLE_AVATARS_DISPLAY}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(permission.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleOpenRoleModal(permission)}
                          className="text-green-600 hover:text-green-900 text-sm"
                        >
                          Manage Roles
                        </button>
                        {canUpdate && (
                          <button
                            onClick={() => handleOpenModal(permission)}
                            className="text-blue-600 hover:text-blue-900 text-sm"
                          >
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(permission)}
                            className="text-red-600 hover:text-red-900 text-sm"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {permissions.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">No permissions found.</p>
            </div>
          )}
        </div>
      </div>

      {/* Permission form modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingPermission ? 'Edit Permission' : 'Add Permission'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="moduleId" className="block text-sm font-medium text-gray-700 mb-1">
              Module
            </label>
            <select
              id="moduleId"
              name="moduleId"
              className={`w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 ${
                formErrors.moduleId ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''
              }`}
              value={formData.moduleId}
              onChange={handleInputChange}
              required
            >
              <option value="">Select a module</option>
              {Array.isArray(modules) &&
                modules.map((module: Module) => (
                  <option key={module.id} value={module.id}>
                    {module.name}
                  </option>
                ))}
            </select>
            {formErrors.moduleId && <p className="mt-1 text-sm text-red-600">{formErrors.moduleId}</p>}
          </div>

          <div>
            <label htmlFor="action" className="block text-sm font-medium text-gray-700 mb-1">
              Action
            </label>
            <select
              id="action"
              name="action"
              className={`w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 ${
                formErrors.action ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''
              }`}
              value={formData.action}
              onChange={handleInputChange}
              required
            >
              <option value="">Select an action</option>
              {commonActions.map((action: string) => (
                <option key={action} value={action}>
                  {action.charAt(0).toUpperCase() + action.slice(1)}
                </option>
              ))}
            </select>
            {formErrors.action && <p className="mt-1 text-sm text-red-600">{formErrors.action}</p>}
            <p className="mt-1 text-xs text-gray-500">Common actions: Create, Read, Update, Delete</p>
          </div>

          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  {editingPermission ? 'Updating...' : 'Creating...'}
                </>
              ) : editingPermission ? (
                'Update Permission'
              ) : (
                'Create Permission'
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Role assignment modal */}
      <Modal
        isOpen={isRoleModalOpen}
        onClose={handleCloseRoleModal}
        title={`Manage Roles - ${selectedPermission?.action} on ${selectedPermission?.module?.name}`}
        size="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Select roles to assign this permission to. Roles that already have this permission are pre-selected.
          </p>

          {/* Available roles */}
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-2">Available Roles ({roles.length})</h4>
            {roles.length === 0 ? (
              <div className="text-center py-4 text-gray-500">
                <p>No roles available</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto border border-gray-200 rounded p-2">
                {roles.map((role: Role) => {
                  const isCurrentlyAssigned = selectedPermission?.rolePermissions?.some(
                    (rp: RolePermission) => rp.role.id === role.id
                  )
                  const isSelected = selectedRoleIds.includes(role.id)

                  return (
                    <label
                      key={role.id}
                      className={`flex items-center p-2 rounded cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleRoleSelection(role.id)}
                        className="mr-3 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                      <div className="flex items-center flex-1">
                        <div className="w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center mr-2">
                          <span className="text-white text-xs font-medium">{role.name[0].toUpperCase()}</span>
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-900">{role.name}</div>
                          <div className="text-xs text-gray-500">{role.description}</div>
                        </div>
                        {isCurrentlyAssigned && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                            Currently Assigned
                          </span>
                        )}
                      </div>
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={handleCloseRoleModal}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Cancel
            </button>
            <button
              onClick={handleAssignPermissionsToRoles}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  Updating...
                </>
              ) : (
                'Update Permission Assignments'
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Permissions
