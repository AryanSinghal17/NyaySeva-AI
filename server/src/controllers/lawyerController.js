const Lawyer = require('../models/Lawyer');

async function getLawyers(req, res) {
  try {
    const lawyers = await Lawyer.find({
      isActive: true,
    })
      .select('name specialty city experienceYears languages')
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: lawyers.length,
      lawyers: lawyers,
    });
  } catch (error) {
    console.error('Get lawyers error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch lawyer profiles. Please try again.',
    });
  }
}

module.exports = { getLawyers };