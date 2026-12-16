const mongoose = require('mongoose');
const { savedStatuses } = require('../services/caseProgress');

const changeSchema = new mongoose.Schema({
  type: { type: String, enum: ['updated', 'status_changed', 'checklist_updated'], required: true },
  at: { type: Date, default: Date.now },
  fields: { type: [String], default: undefined },
  fromStatus: String,
  toStatus: String,
}, { _id: false });

const caseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minLength: [3, 'Title must contain at least 3 characters'],
      maxLength: [100, 'Title cannot exceed 100 characters'],
    },

    description: {
      type: String,
      required: true,
      trim: true,
      minLength: [10, 'Description must contain at least 10 characters'],
      maxLength: [3000, 'Description cannot exceed 3000 characters'],
    },

    category: {
      type: String,
      required: true,
      enum: ['court', 'consumer', 'fir'],
    },

    city: {
      type: String,
      required: true,
      trim: true,
      maxLength: [80, 'City cannot exceed 80 characters'],
    },

    language: {
      type: String,
      required: true,
      enum: ['English', 'Hindi'],
      default: 'English',
    },

    status: {
      type: String,
      required: true,
      enum: savedStatuses,
      default: 'open',
    },

    checklist: {
      details: { type: Boolean, default: false },
      papers: { type: Boolean, default: false },
      questions: { type: Boolean, default: false },
    },

    // Load edit events on the detail page only. Creation already has createdAt.
    changes: { type: [changeSchema], select: false, default: [] },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

const Case = mongoose.model('Case', caseSchema);

module.exports = Case;
