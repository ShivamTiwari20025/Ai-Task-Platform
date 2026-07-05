const Task = require('../models/Task');
const { enqueueTask } = require('../config/redis');
const { OPERATION_TYPES } = require('../models/Task');

async function createTask(req, res, next) {
  try {
    const { title, inputText, operationType } = req.body;

    if (!title || !inputText || !operationType) {
      return res.status(400).json({ message: 'title, inputText and operationType are required' });
    }
    if (!OPERATION_TYPES.includes(operationType)) {
      return res.status(400).json({ message: `operationType must be one of: ${OPERATION_TYPES.join(', ')}` });
    }

    const task = await Task.create({
      user: req.user.id,
      title,
      inputText,
      operationType,
      status: 'pending',
      logs: [{ message: 'Task created and queued' }],
    });

    await enqueueTask(task._id.toString());

    return res.status(201).json({ task });
  } catch (err) {
    return next(err);
  }
}

async function listTasks(req, res, next) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = { user: req.user.id };
    if (status) query.status = status;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Task.countDocuments(query),
    ]);

    return res.json({
      tasks,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTask(req, res, next) {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user.id });
    if (!task) return res.status(404).json({ message: 'Task not found' });
    return res.json({ task });
  } catch (err) {
    return next(err);
  }
}

module.exports = { createTask, listTasks, getTask };
