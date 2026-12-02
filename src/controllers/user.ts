import { RequestHandler } from "express";
import { authenticateUser } from "../helpers/auth";

export const getCurrentUser: RequestHandler = async (req, res) => {
  const user = await authenticateUser(req);

  return res.status(200).json({
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  });
};
