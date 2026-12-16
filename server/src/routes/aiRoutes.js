const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const { protect } = require('../middleware/authMiddleware');
const { aiLimit } = require('../middleware/security');
const { chatWithAI } = require('../controllers/aiController');
const { readChat, clearChat } = require('../services/chatMemory');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 4, fieldSize: 10000 },
});

function matchesImageType(file) {
  const bytes = file.buffer;
  if (file.mimetype === 'image/jpeg') return bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
  if (file.mimetype === 'image/png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (file.mimetype === 'image/webp') {
    return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

function receivePhoto(req, res, next) {
  upload.single('photo')(req, res, async (error) => {
    if (error || (req.file && !matchesImageType(req.file))) {
      return res.status(400).json({
        success: false,
        message: 'Use one JPEG, PNG or WebP photo up to 10 MB.',
      });
    }
    if (!req.file) return next();

    // Decode the actual image, respect camera rotation and strip metadata before AI.
    try {
      const photo = sharp(req.file.buffer, { limitInputPixels: 40000000 });
      const { format, pages } = await photo.metadata();
      if ('image/' + format !== req.file.mimetype || pages > 1) {
        throw new Error('Unsupported image');
      }
      const buffer = await photo.autoOrient()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: 'white' })
        .jpeg({ quality: 90 })
        .toBuffer();
      req.file = { buffer, mimetype: 'image/jpeg', size: buffer.length };
    } catch {
      return res.status(400).json({
        success: false,
        message: 'Choose a readable, still JPEG, PNG or WebP photo up to 40 megapixels.',
      });
    }
    return next();
  });
}

router.post('/chat', protect, aiLimit, receivePhoto, chatWithAI);
router.get('/chat', protect, readChat);
router.delete('/chat', protect, clearChat);

module.exports = router;

