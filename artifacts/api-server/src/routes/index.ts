import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import usersRouter from "./users.js";
import projectsRouter from "./projects.js";
import contributionsRouter from "./contributions.js";
import credentialsRouter from "./credentials.js";
import statsRouter from "./stats.js";
import uploadRouter from "./upload.js";
import activityRouter from "./activity.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(projectsRouter);
router.use(contributionsRouter);
router.use(credentialsRouter);
router.use(statsRouter);
router.use(uploadRouter);
router.use(activityRouter);

export default router;
