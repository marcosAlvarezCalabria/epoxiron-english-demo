import { Router } from "express";
import multer from "multer";
import { VoiceController } from "../controllers/VoiceController.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { parseVoiceAlbaranRequestSchema } from "../schemas/voiceSchemas.js";
import { demoVoiceAudioMaxBytes } from "../config/demoVoice.js";
import { DomainException } from "../domain/exceptions/DomainException.js";

export const buildVoiceRouter = (controller: VoiceController, demo = false) => {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: demo ? { fileSize: demoVoiceAudioMaxBytes, files: 1, fields: 1, fieldSize: 16 } : { fileSize: 25 * 1024 * 1024 }
  });

  router.post("/parse-albaran", async (request, _response, next) => {
    try {
      if (!demo) request.body = parseVoiceAlbaranRequestSchema.parse(request.body);
      next();
    } catch (error) {
      next(error);
    }
  }, asyncHandler(controller.parseAlbaran));

  const singleAudio = upload.single("audio");
  router.post(
    "/parse-albaran-audio",
    (request, response, next) => singleAudio(request, response, (error: unknown) => {
      if (demo && error) {
        return next(error instanceof Error && "code" in error && error.code === "LIMIT_FILE_SIZE"
          ? new DomainException("El audio supera el límite permitido", 413)
          : new DomainException("La solicitud de audio no es válida", 400));
      }
      next(error);
    }),
    asyncHandler(controller.parseAlbaranAudio)
  );

  return router;
};
