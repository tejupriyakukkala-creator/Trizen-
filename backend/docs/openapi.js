const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ServiceHub API',
    version: '1.0.0',
    description:
      'ServiceHub REST API for Service Provider Onboarding, Protected Document Verification, Administration Analytics, Notifications, and AI Onboarding Assistance.',
  },
  servers: [
    {
      url: '/api',
      description: 'API Base Path',
    },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'servicehub_token',
        description: 'HttpOnly JWT session cookie set by login/register/google endpoints.',
      },
      csrfHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'X-CSRF-Token',
        description: 'Required on mutating requests (POST/PUT/PATCH/DELETE) when using cookieAuth.',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Public'],
        summary: 'API and database health check',
        responses: {
          200: { description: 'Service is healthy and connected to MongoDB' },
          503: { description: 'Database disconnected' },
        },
      },
    },
    '/categories': {
      get: {
        tags: ['Public'],
        summary: 'List active service categories and subcategories',
        responses: { 200: { description: 'Categories list' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new Service Provider',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'phone', 'password', 'confirmPassword', 'acceptTerms'],
                properties: {
                  name: { type: 'string', example: 'Jordan Taylor' },
                  email: { type: 'string', example: 'jordan@example.com' },
                  phone: { type: 'string', example: '+15551234567' },
                  password: { type: 'string', example: 'StrongPass!123' },
                  confirmPassword: { type: 'string', example: 'StrongPass!123' },
                  acceptTerms: { type: 'boolean', example: true },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Registration successful; HttpOnly cookie & CSRF token returned' },
          400: { description: 'Validation error' },
          409: { description: 'Duplicate email' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign in as Service Provider or Administrator',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated user and CSRF token' },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/google': {
      post: {
        tags: ['Authentication'],
        summary: 'Sign in or register as Service Provider using Google ID token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['credential'],
                properties: { credential: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated user and CSRF token' },
          401: { description: 'Invalid or unverified Google token' },
          503: { description: 'Google OAuth not configured' },
        },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Request a password reset email',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Generic confirmation returned without leaking account existence' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset password with a valid reset token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'password', 'confirmPassword'],
                properties: {
                  token: { type: 'string' },
                  password: { type: 'string' },
                  confirmPassword: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password updated' },
          400: { description: 'Invalid or expired reset token' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Clear session cookie',
        responses: { 200: { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Return authenticated user and CSRF token',
        security: [{ cookieAuth: [] }],
        responses: {
          200: { description: 'Authenticated user profile' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/providers/profile': {
      get: {
        tags: ['Provider (Protected)'],
        summary: 'Get provider onboarding profile, application status, completion, and readiness',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Provider profile bundle' }, 403: { description: 'Provider role required' } },
      },
      put: {
        tags: ['Provider (Protected)'],
        summary: 'Save onboarding fields (locked when Pending or Under Review)',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'Profile saved' }, 409: { description: 'Application locked during review' } },
      },
    },
    '/providers/photo': {
      post: {
        tags: ['Provider (Protected)'],
        summary: 'Upload profile photo (multipart/form-data field: photo)',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'Photo uploaded' }, 400: { description: 'Invalid file type/size' } },
      },
    },
    '/providers/documents': {
      post: {
        tags: ['Provider (Protected)'],
        summary: 'Upload private verification document (multipart/form-data: document, docType)',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 201: { description: 'Document stored with authenticated Cloudinary access' } },
      },
    },
    '/providers/documents/{documentId}': {
      get: {
        tags: ['Provider (Protected)'],
        summary: 'Stream or download own verification document',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'documentId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Document binary stream' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Provider (Protected)'],
        summary: 'Delete uploaded verification document (Draft/Rejected only)',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        parameters: [{ name: 'documentId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Document deleted' } },
      },
    },
    '/providers/submit': {
      post: {
        tags: ['Provider (Protected)'],
        summary: 'Submit completed Draft application for verification',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'Submitted' }, 400: { description: 'Mandatory fields/docs missing' } },
      },
    },
    '/providers/resubmit': {
      post: {
        tags: ['Provider (Protected)'],
        summary: 'Resubmit a Rejected application after updates',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'Resubmitted' } },
      },
    },
    '/providers/status': {
      get: {
        tags: ['Provider (Protected)'],
        summary: 'Get application status, remarks, and sanitized history',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Status payload' } },
      },
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Live analytics KPIs, chart aggregations, and recent registrations',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Analytics payload' }, 403: { description: 'Admin role required' } },
      },
    },
    '/admin/providers': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Search, filter, sort, and paginate providers',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', schema: { type: 'string' } },
          { name: 'dateTo', in: 'query', schema: { type: 'string' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string' } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { 200: { description: 'Paginated provider list' } },
      },
    },
    '/admin/providers/export': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Export filtered provider records to sanitized CSV',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'CSV file' } },
      },
    },
    '/admin/providers/bulk-review': {
      patch: {
        tags: ['Admin (Protected)'],
        summary: 'Bulk review selected applications',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'Batch review summary' } },
      },
    },
    '/admin/providers/{id}': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Inspect full provider & application details',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Detailed provider bundle' } },
      },
    },
    '/admin/providers/{id}/documents/{documentId}': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Authorized stream/download of private verification document',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'documentId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'download', in: 'query', schema: { type: 'string', enum: ['1'] } },
        ],
        responses: { 200: { description: 'Document binary stream' }, 403: { description: 'Admin role required' } },
      },
    },
    '/admin/providers/{id}/review': {
      patch: {
        tags: ['Admin (Protected)'],
        summary: 'Review provider application (under_review, approve, reject, request_info)',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Decision saved' }, 400: { description: 'Validation error' } },
      },
    },
    '/admin/applications': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Paginated applications queue',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Paginated applications' } },
      },
    },
    '/admin/applications/{id}': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Inspect application detail',
        security: [{ cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Application detail' } },
      },
    },
    '/admin/activity': {
      get: {
        tags: ['Admin (Protected)'],
        summary: 'Global chronological audit trail of application review events',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Audit logs' } },
      },
    },
    '/admin/categories': {
      post: {
        tags: ['Admin (Protected)'],
        summary: 'Create a new service category',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 201: { description: 'Category created' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications (Protected)'],
        summary: 'List user notifications and unread count',
        security: [{ cookieAuth: [] }],
        responses: { 200: { description: 'Notifications list' } },
      },
    },
    '/notifications/read-all': {
      patch: {
        tags: ['Notifications (Protected)'],
        summary: 'Mark all notifications as read',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        responses: { 200: { description: 'All marked read' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications (Protected)'],
        summary: 'Mark single notification as read',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Notification marked read' } },
      },
    },
    '/ai/assist': {
      post: {
        tags: ['AI Assistant (Protected)'],
        summary: 'Context-aware onboarding and compliance assistant',
        security: [{ cookieAuth: [], csrfHeader: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: {
                  message: { type: 'string' },
                  language: { type: 'string', default: 'English' },
                  contextPage: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Grounded assistant reply' } },
      },
    },
  },
};

module.exports = openApiSpec;
