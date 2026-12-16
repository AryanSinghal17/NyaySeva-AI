const mongoose = require('mongoose');
const Case = require('../models/case');
const { checklistKeys, normalizeStatus } = require('../services/caseProgress');
const { withProgress, listWithProgress, caseDetail } = require('../services/caseView');
const { clearCaseChats } = require('../services/chatMemory');

async function createCase(req, res) {
  try {
    const {
      title,
      description,
      category,
      city,
      language = "English",
    } = req.body || {};

    // Check that the supplied fields are text
    if (
      typeof title !== "string" ||
      typeof description !== "string" ||
      typeof category !== "string" ||
      typeof city !== "string" ||
      typeof language !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Case details must be provided as text.",
      });
    }

    // Prepare the case using only the allowed fields
    const newCase = new Case({
      user: req.user._id,
      title,
      description,
      category,
      city,
      language,
    });

    // save() runs the Mongoose schema validators before writing.
    await newCase.save();

    return res.status(201).json({
      success: true,
      message: "Case created successfully.",
      case: withProgress(newCase.toObject(), null),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false, message: 'Check your case details, field lengths, category and language.',
      });
    }
    console.error("Create case error:", error.name, error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to create your case. Please try again.",
    });
  }
}

async function getMyCases(req, res) {
  try {
    const cases = await Case.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });
    const items = await listWithProgress(req.user._id, cases.map(item => item.toObject()));

    return res.status(200).json({
      success: true,
      count: cases.length,
      cases: items,
    });
  } catch (error) {
    console.error('Get my cases error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch your cases. Please try again.',
    });
  }
}

async function getCaseById(req, res) {
  return readCase(req, res, false);
}

async function getCaseActivity(req, res) {
  return readCase(req, res, true);
}

async function readCase(req, res, activityOnly) {
  try {
    const { id } = req.params;

    // Check the case ID's format
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.',
      });
    }

    // Find this case only if the logged-in user owns it
    const caseItem = await Case.findOne({
      _id: id,
      user: req.user._id,
    }).select('+changes');

    if (!caseItem) {
      return res.status(404).json({
        success: false,
        message: 'Case not found.',
      });
    }

    const detail = await caseDetail(caseItem.toObject());
    if (activityOnly) {
      return res.json({ success: true, count: detail.activity.length, activity: detail.activity });
    }
    return res.json({ success: true, case: detail });
  } catch (error) {
    console.error('Get case error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch this case. Please try again.',
    });
  }
}

async function updateCase(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.',
      });
    }

    // Define which fields the user can change
    const allowedFields = [
      'title',
      'description',
      'category',
      'city',
      'language',
      'status',
    ];

    const { checklist, ...updates } = req.body || {};
    const fields = Object.keys(updates);
    if ((!fields.length && checklist === undefined) ||
        fields.some(field => !allowedFields.includes(field) || typeof updates[field] !== 'string')) {
      return res.status(400).json({
        success: false,
        message: 'Send valid case fields or a checklist update.',
      });
    }

    if (checklist !== undefined && (!checklist || typeof checklist !== 'object' ||
        Array.isArray(checklist) || !Object.keys(checklist).length ||
        Object.keys(checklist).some(key => !checklistKeys.includes(key) || typeof checklist[key] !== 'boolean'))) {
      return res.status(400).json({
        success: false, message: 'Use true or false for details, papers or questions.',
      });
    }

    // Find the case belonging to the logged-in user
    const caseItem = await Case.findOne({
      _id: id,
      user: req.user._id,
    }).select('+changes');

    if (!caseItem) {
      return res.status(404).json({
        success: false,
        message: 'Case not found.',
      });
    }

    const previousStatus = caseItem.status;
    for (const field of fields) {
      caseItem[field] = field === 'status' ? normalizeStatus(updates.status) : updates[field];
    }
    for (const key of Object.keys(checklist || {})) {
      caseItem.checklist[key] = checklist[key];
    }

    if (caseItem.status === 'draft_ready' && caseItem.category !== 'fir') {
      return res.status(400).json({ success: false, message: 'Draft ready applies only to FIR cases.' });
    }

    // Save each change and its activity together. Repeating a PATCH adds no event.
    const edits = fields.filter(key => key !== 'status' && caseItem.isModified(key));
    if (edits.length) caseItem.changes.push({ type: 'updated', fields: edits });
    if (caseItem.isModified('status')) {
      caseItem.changes.push({
        type: 'status_changed', fromStatus: previousStatus, toStatus: caseItem.status,
      });
    }
    const ticks = checklistKeys.filter(key => caseItem.isModified('checklist.' + key));
    if (ticks.length) caseItem.changes.push({ type: 'checklist_updated', fields: ticks });
    if (caseItem.isModified()) await caseItem.save();

    return res.status(200).json({
      success: true,
      message: 'Case updated successfully.',
      case: await caseDetail(caseItem.toObject()),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false, message: 'Check your case details, field lengths and allowed values.',
      });
    }
    if (error.name === 'VersionError') {
      return res.status(409).json({ success: false, message: 'Case changed. Reload and try again.' });
    }
    console.error('Update case error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to update your case. Please try again.',
    });
  }
}

async function deleteCase(req, res) {
  try {
    const { id } = req.params;

    // Check the ID format
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.',
      });
    }

    // Delete only a case owned by the logged-in user
    const deletedCase = await Case.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!deletedCase) {
      return res.status(404).json({
        success: false,
        message: 'Case not found.',
      });
    }

    clearCaseChats(req.user._id, deletedCase._id);
    return res.status(200).json({
      success: true,
      message: 'Case deleted successfully.',
    });
  } catch (error) {
    console.error('Delete case error:', error.name, error.code);

    return res.status(500).json({
      success: false,
      message: 'Unable to delete this case. Please try again.',
    });
  }
}
module.exports = { createCase, getMyCases, getCaseById, getCaseActivity, updateCase, deleteCase };
