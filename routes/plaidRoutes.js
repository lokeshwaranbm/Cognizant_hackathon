import { Router } from "express";
import {
  createLinkTokenHandler,
  exchangePublicTokenHandler,
  syncTransactionsHandler
} from "../controllers/plaidController.js";

const router = Router();

router.post("/create-link-token", createLinkTokenHandler);
router.post("/exchange-public-token", exchangePublicTokenHandler);
router.post("/sync-transactions", syncTransactionsHandler);

export default router;
