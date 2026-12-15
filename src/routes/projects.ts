import { Router } from "express";
import {
  createProject,
  editProject,
  getProject,
  leaveProject,
  listProjects,
} from "../controllers/projects";

const router = Router();

router.get("/", listProjects);
router.get("/:projectId", getProject);
router.post("/", createProject);
router.put("/:projectId", editProject);
router.delete("/:projectId", leaveProject);

export const projectsRouter = router;
