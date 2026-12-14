import { Router } from "express";
import { getCurrentUser } from "../controllers/user";

const router = Router();

router.get("/", getCurrentUser);

export const userRouter = router;
