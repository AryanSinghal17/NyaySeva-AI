const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    case: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Case',
      required: true,
    },

    lawyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lawyer',
      required: true,
    },

    scheduledAt: {
      type: Date,
      required: true,
    },

    cancelledAt: Date,

    durationMinutes: {
      type: Number,
      required: true,
      enum: [30],
      default: 30,
    },

    status: {
      type: String,
      required: true,
      enum: ['scheduled', 'cancelled', 'completed'],
      default: 'scheduled',
    },
  },
  {
    timestamps: true,
  }
);

// Fixed 30-minute slots. Cancellation frees both calendars, even for simultaneous requests.
consultationSchema.index(
  { lawyer: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: 'scheduled' } }
);

consultationSchema.index(
  { user: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: 'scheduled' } }
);

const Consultation = mongoose.model(
  'Consultation',
  consultationSchema
);

module.exports = Consultation;
