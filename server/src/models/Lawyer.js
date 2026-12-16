const mongoose = require('mongoose');

const lawyerSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxLength: 100,
    },

    specialty: {
      type: String,
      required: true,
      enum: ['court', 'consumer', 'fir', 'general'],
    },

    city: {
      type: String,
      required: true,
      trim: true,
      maxLength: 80,
    },

    experienceYears: {
      type: Number,
      required: true,
      min: 0,
    },

    languages: {
      type: [String],
      default: ['English'],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Lawyer = mongoose.model('Lawyer', lawyerSchema);

module.exports = Lawyer;
