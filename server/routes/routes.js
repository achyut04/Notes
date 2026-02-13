const express = require("express");
const router = express.Router();
const { chatCompletion } = require("../utils/chatCompletion");
const { prisma } = require("../utils/db");
const authenticate = require("../middleware/authMiddleware");

const model = "qwen/qwen3-235b-a22b-2507";

async function generateTagsForContent(content) {
  if (!content || !content.trim()) return [];
  try {
    const response = await chatCompletion({
      model: model,
      messages: [
        {
          role: "user",
          content: `Extract 3-6 short, relevant topic tags that best desribes the content of the note. Return ONLY a JSON array of strings, nothing else. Example: ["javascript","web development","react"]

Note content:
${content.slice(0, 2000)}`,
        },
      ],
    });
    const raw = response.choices[0].message.content.trim();
    const match = raw.match(/\[[\s\S]*\]/);
    if (match) {
      const tags = JSON.parse(match[0]);
      return tags
        .filter((t) => typeof t === "string")
        .map((t) => t.toLowerCase().trim())
        .filter((t) => t.length > 0)
        .slice(0, 8);
    }
    return [];
  } catch (error) {
    console.error("Error generating tags:", error);
    return [];
  }
}

router.post("/summarize/:id", authenticate, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });

    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }
    const response = await chatCompletion({
      model: model,
      messages: [
        { role: "user", content: `Summarize this note:\n\n${note.content}` },
      ],
    });
    const summary = response.choices[0].message.content;
    console.log(summary);
    res.json({ summary });
  } catch (error) {
    console.error("Error summarizing note:", error);
    res.status(500).json({ error: "Failed to summarize note" });
  }
});

router.post("/notes/:id/generate-tags", authenticate, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }

    const tags = await generateTagsForContent(note.content);
    const updatedNote = await prisma.note.update({
      where: { id },
      data: { tags },
    });

    res.json(updatedNote);
  } catch (error) {
    console.error("Error generating tags:", error);
    res.status(500).json({ error: "Failed to generate tags" });
  }
});

router.post("/notes", authenticate, async (req, res) => {
  const { title, content } = req.body;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.create({
      data: { title, content, userId },
    });
    res.json(note);
  } catch (error) {
    console.error("Error creating note:", error);
    res.status(500).json({ error: "Failed to create note" });
  }
});

router.get("/notes", authenticate, async (req, res) => {
  const userId = req.user.userId;

  try {
    const notes = await prisma.note.findMany({
      where: { userId },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    });
    res.json(notes);
  } catch (error) {
    console.error("Error fetching notes:", error);
    res.status(500).json({ error: "Failed to fetch notes" });
  }
});

router.delete("/notes/:id", authenticate, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });

    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    await prisma.note.delete({ where: { id } });
    res.json({ message: "Note deleted successfully" });
  } catch (error) {
    console.error("Error deleting note:", error);
    res.status(500).json({ error: "Failed to delete note" });
  }
});

router.put("/notes/:id", authenticate, async (req, res) => {
  const { id } = req.params;
  const { title, content } = req.body;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });

    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const updatedNote = await prisma.note.update({
      where: { id },
      data: { title, content },
    });

    res.json(updatedNote);
  } catch (error) {
    console.error("Error updating note:", error);
    res.status(500).json({ error: "Failed to update note" });
  }
});

router.patch("/notes/:id/pin", authenticate, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }

    const updatedNote = await prisma.note.update({
      where: { id },
      data: { isPinned: !note.isPinned },
    });

    res.json(updatedNote);
  } catch (error) {
    console.error("Error toggling pin:", error);
    res.status(500).json({ error: "Failed to toggle pin" });
  }
});

router.post("/notes/:id/chat", authenticate, async (req, res) => {
  const { id } = req.params;
  const { message, history } = req.body;
  const userId = req.user.userId;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message is required" });
  }

  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }

    const messages = [
      {
        role: "system",
        content: `You are a helpful AI assistant for a note-taking app. The user is asking about the following note:

Title: ${note.title}
Tags: ${note.tags.join(", ") || "none"}
Content:
${note.content.slice(0, 4000)}

Help the user with questions about this note. You can summarize, explain, suggest improvements, extract action items, answer questions about the content, or help with any other task related to the note. Be concise and helpful.`,
      },
    ];

    if (history && Array.isArray(history)) {
      const recentHistory = history.slice(-20);
      for (const msg of recentHistory) {
        messages.push({
          role: msg.role === "user" ? "user" : "assistant",
          content: msg.content,
        });
      }
    }

    messages.push({ role: "user", content: message });

    const response = await chatCompletion({
      model: model,
      messages,
    });

    const reply = response.choices[0].message.content;
    res.json({ reply });
  } catch (error) {
    console.error("Error in AI chat:", error);
    res.status(500).json({ error: "Failed to get AI response" });
  }
});

router.post("/notes/:id/checkpoints", authenticate, async (req, res) => {
  const { id } = req.params;
  const { label } = req.body;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }

    const checkpoint = await prisma.noteCheckpoint.create({
      data: {
        title: note.title,
        content: note.content,
        tags: note.tags,
        label: label || `Checkpoint ${new Date().toLocaleString()}`,
        noteId: id,
      },
    });

    res.json(checkpoint);
  } catch (error) {
    console.error("Error creating checkpoint:", error);
    res.status(500).json({ error: "Failed to create checkpoint" });
  }
});

router.get("/notes/:id/checkpoints", authenticate, async (req, res) => {
  const { id } = req.params;
  const userId = req.user.userId;

  try {
    const note = await prisma.note.findUnique({ where: { id } });
    if (!note || note.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized or Note not found" });
    }

    const checkpoints = await prisma.noteCheckpoint.findMany({
      where: { noteId: id },
      orderBy: { createdAt: "desc" },
    });

    res.json(checkpoints);
  } catch (error) {
    console.error("Error fetching checkpoints:", error);
    res.status(500).json({ error: "Failed to fetch checkpoints" });
  }
});

router.post(
  "/notes/:id/checkpoints/:checkpointId/restore",
  authenticate,
  async (req, res) => {
    const { id, checkpointId } = req.params;
    const userId = req.user.userId;

    try {
      const note = await prisma.note.findUnique({ where: { id } });
      if (!note || note.userId !== userId) {
        return res
          .status(403)
          .json({ error: "Unauthorized or Note not found" });
      }

      const checkpoint = await prisma.noteCheckpoint.findUnique({
        where: { id: checkpointId },
      });
      if (!checkpoint || checkpoint.noteId !== id) {
        return res.status(404).json({ error: "Checkpoint not found" });
      }

      const restoredNote = await prisma.note.update({
        where: { id },
        data: {
          title: checkpoint.title,
          content: checkpoint.content,
          tags: checkpoint.tags,
        },
      });

      res.json(restoredNote);
    } catch (error) {
      console.error("Error restoring checkpoint:", error);
      res.status(500).json({ error: "Failed to restore checkpoint" });
    }
  },
);

router.delete(
  "/notes/:id/checkpoints/:checkpointId",
  authenticate,
  async (req, res) => {
    const { id, checkpointId } = req.params;
    const userId = req.user.userId;

    try {
      const note = await prisma.note.findUnique({ where: { id } });
      if (!note || note.userId !== userId) {
        return res
          .status(403)
          .json({ error: "Unauthorized or Note not found" });
      }

      const checkpoint = await prisma.noteCheckpoint.findUnique({
        where: { id: checkpointId },
      });
      if (!checkpoint || checkpoint.noteId !== id) {
        return res.status(404).json({ error: "Checkpoint not found" });
      }

      await prisma.noteCheckpoint.delete({ where: { id: checkpointId } });
      res.json({ message: "Checkpoint deleted successfully" });
    } catch (error) {
      console.error("Error deleting checkpoint:", error);
      res.status(500).json({ error: "Failed to delete checkpoint" });
    }
  },
);

module.exports = router;
