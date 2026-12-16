const mongoose = require('mongoose');
const Consultation = require('../models/Consultation');
const Case = require('../models/case');
const Lawyer = require('../models/Lawyer');

const allowedTimes = [
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '14:00',
  '14:30',
];

function isValidBookingDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  // Reject impossible dates such as February 30 that JavaScript rolls into March.
  const calendarDate = new Date(date + 'T00:00:00.000Z');
  return !Number.isNaN(calendarDate.getTime()) &&
    calendarDate.toISOString().slice(0, 10) === date;
}

function getSlotStart(date, time) {
  // All six times are in India Standard Time, regardless of the server's timezone.
  return new Date(date + 'T' + time + ':00+05:30');
}

async function getAvailableSlots(req, res) {
  try {
    const { lawyerId, date } = req.query;

    if (!mongoose.isObjectIdOrHexString(lawyerId) || !isValidBookingDate(date)) {
      return res.status(400).json({
        success: false,
        message: 'Provide a valid lawyer ID and date (YYYY-MM-DD).',
      });
    }

    const lawyer = await Lawyer.exists({ _id: lawyerId, isActive: true });
    if (!lawyer) {
      return res.status(404).json({
        success: false,
        message: 'Lawyer profile not found.',
      });
    }

    const slots = allowedTimes.map(time => ({
      time,
      start: getSlotStart(date, time),
    }));

    // Hide slots taken by this lawyer or by the signed-in user on any case.
    const bookings = await Consultation.find({
      $or: [{ lawyer: lawyerId }, { user: req.user._id }],
      status: 'scheduled',
      scheduledAt: { $in: slots.map(slot => slot.start) },
    }).select('scheduledAt -_id');

    const bookedTimes = bookings.map(booking => booking.scheduledAt.getTime());
    const now = Date.now();
    const availableSlots = [];

    for (const slot of slots) {
      const start = slot.start.getTime();
      if (start > now && !bookedTimes.includes(start)) {
        availableSlots.push(slot.time);
      }
    }

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      success: true,
      date,
      timeZone: 'Asia/Kolkata',
      count: availableSlots.length,
      availableSlots,
    });
  } catch (error) {
    console.error('Get available slots error:', error.name, error.code);
    return res.status(500).json({
      success: false,
      message: 'Unable to fetch available slots. Please try again.',
    });
  }
}

async function createConsultation(req, res) {
  try {
    const { caseId, lawyerId, date, time } = req.body || {};

    // 1. Check both IDs
    if (
      !mongoose.isObjectIdOrHexString(caseId) ||
      !mongoose.isObjectIdOrHexString(lawyerId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Provide valid case and lawyer IDs.',
      });
    }

    // Use the same date and time rules as the availability endpoint.
    if (!isValidBookingDate(date) || !allowedTimes.includes(time)) {
      return res.status(400).json({
        success: false,
        message: 'Use a valid YYYY-MM-DD date and an allowed time slot.',
      });
    }

    const scheduledAt = getSlotStart(date, time);

    if (scheduledAt.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Choose a future appointment time.',
      });
    }

    // Check that this user owns the related case
    const caseItem = await Case.findOne({
      _id: caseId,
      user: req.user._id,
    });

    if (!caseItem) {
      return res.status(404).json({
        success: false,
        message: 'Case not found.',
      });
    }

    // Check that the profile exists and is active
    const lawyer = await Lawyer.findOne({
      _id: lawyerId,
      isActive: true,
    });

    if (!lawyer) {
      return res.status(404).json({
        success: false,
        message: 'Lawyer profile not found.',
      });
    }

    // Save the booking
    const consultation = await Consultation.create({
      user: req.user._id,
      case: caseItem._id,
      lawyer: lawyer._id,
      scheduledAt,
    });

    return res.status(201).json({
      success: true,
      message: 'Consultation booking created.',
      consultation: consultation,
    });
  } catch (error) {
    // MongoDB handles simultaneous bookings even if both forms showed the time as free.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: error.keyPattern?.user
          ? 'You already have a consultation at that time. Choose another time.'
          : 'That slot is already booked. Choose another time.',
      });
    }

    console.error('Create consultation error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to create your booking. Please try again.',
    });
  }
}
async function getMyConsultations(req, res) {
  try {
    const consultations = await Consultation.find({
      user: req.user._id,
    })
      .populate('lawyer', 'name specialty city')
      .populate({ path: 'case', select: 'title', match: { user: req.user._id } })
      .sort({ scheduledAt: 1 });

    return res.status(200).json({
      success: true,
      count: consultations.length,
      consultations: consultations,
    });
  } catch (error) {
    console.error('Get consultations error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch your bookings. Please try again.',
    });
  }
}

async function cancelConsultation(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid consultation ID.',
      });
    }

    const myBooking = { _id: id, user: req.user._id };

    // Check eligibility in the update so two requests cannot both cancel the booking.
    const consultation = await Consultation.findOneAndUpdate(
      {
        ...myBooking,
        status: 'scheduled',
        scheduledAt: { $gt: new Date() },
      },
      { $set: { status: 'cancelled', cancelledAt: new Date() } },
      { returnDocument: 'after', runValidators: true }
    );

    if (consultation) {
      return res.status(200).json({
        success: true,
        message: 'Consultation cancelled successfully.',
        consultation,
      });
    }

    // Only disclose a booking's status to its owner.
    const belongsToUser = await Consultation.exists(myBooking);
    if (!belongsToUser) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found.',
      });
    }

    return res.status(409).json({
      success: false,
      message: 'Only upcoming scheduled consultations can be cancelled.',
    });
  } catch (error) {
    console.error('Cancel consultation error:', error.name, error.code);
    return res.status(500).json({
      success: false,
      message: 'Unable to cancel your consultation. Please try again.',
    });
  }
}

module.exports = {
  createConsultation,
  getMyConsultations,
  cancelConsultation,
  getAvailableSlots,
};
