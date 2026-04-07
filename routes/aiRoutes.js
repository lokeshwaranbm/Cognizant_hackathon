import { Router } from "express";
import { askAiHandler, demoAiRunHandler } from "../controllers/aiController.js";

const router = Router();

router.post("/ask-ai", askAiHandler);
router.post("/demo-ai-run", demoAiRunHandler);
router.get("/demo-ai-run", demoAiRunHandler);

export default router;
