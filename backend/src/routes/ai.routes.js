import { Router } from 'express';
import {
  aiPartsSearchController,
  capabilitiesController,
  chatController,
  compatibilityController,
  speechToTextController,
  ttsSynthesizeController,
  ttsVoicesController,
  visionIdentifyController,
} from '../controllers/ai.controller.js';
import { uploadPartImage } from '../middleware/upload.middleware.js';

const router = Router();

router.get('/capabilities', capabilitiesController);
router.post('/chat', chatController);
router.get('/parts-search', aiPartsSearchController);
router.get('/compatibility', compatibilityController);
router.post('/vision-identify', uploadPartImage.single('image'), visionIdentifyController);
router.post('/speech-to-text', speechToTextController);
router.get('/tts/voices', ttsVoicesController);
router.post('/tts', ttsSynthesizeController);

export default router;
