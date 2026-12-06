const { z } = require('zod');

const assistSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Please enter a question or prompt.')
    .max(1000, 'Prompt cannot exceed 1000 characters.'),
  language: z.string().trim().max(40).optional().default('English'),
  contextPage: z.string().trim().max(80).optional().default('general'),
});

module.exports = {
  assistSchema,
};
