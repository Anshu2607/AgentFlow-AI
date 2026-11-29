import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AgentFlow AI backend is running",
    data: {
      service: "agentflow-backend",
      version: "1.0.0",
      status: "healthy",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.get("/ready", (req, res) => {
  const isConnected =
    mongoose.connection.readyState === 1;

  res.status(isConnected ? 200 : 503).json({
    success: isConnected,
    data: {
      service: "agentflow-backend",
      status: isConnected ? "ready" : "not_ready",
      database: isConnected
        ? "connected"
        : "disconnected",
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;