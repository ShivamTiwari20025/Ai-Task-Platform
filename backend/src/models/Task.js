const mongoose = require('mongoose');

const OPERATION_TYPES = ['uppercase', 'lowercase', 'reverse', 'word_count'];
const TASK_STATUSES = ['pending', 'running', 'success', 'failed'];

const logEntrySchema = new mongoose.Schema(
  {
    message: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    inputText: { type: String, required: true },
    operationType: { type: String, enum: OPERATION_TYPES, required: true },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'pending',
      index: true,
    },
    result: { type: String, default: null },
    logs: { type: [logEntrySchema], default: [] },
    errorMessage: { type: String, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Compound index: most common query is "a user's tasks, most recent first,
// optionally filtered by status" -- this index serves all three shapes.
taskSchema.index({ user: 1, createdAt: -1 });
taskSchema.index({ user: 1, status: 1, createdAt: -1 });
// Supports the worker's polling / claiming queries.
taskSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model('Task', taskSchema);
module.exports.OPERATION_TYPES = OPERATION_TYPES;
module.exports.TASK_STATUSES = TASK_STATUSES;
