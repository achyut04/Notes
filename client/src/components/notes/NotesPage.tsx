import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { NotesSidebar } from "./NotesSidebar";
import { NoteEditor } from "./NoteEditor";
import { notesAPI, Note, ChatMessage } from "@/lib/api";
import { toast } from "sonner";

export const NotesPage = () => {
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [summary, setSummary] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const queryClient = useQueryClient();

  const chatHistoryRef = useRef<Map<string, ChatMessage[]>>(new Map());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["notes"],
    queryFn: notesAPI.getAll,
  });

  const { data: checkpoints = [], refetch: refetchCheckpoints } = useQuery({
    queryKey: ["checkpoints", selectedNote?.id],
    queryFn: () => notesAPI.getCheckpoints(selectedNote!.id),
    enabled: !!selectedNote && !selectedNote.id.startsWith("temp-"),
  });

  const createNoteMutation = useMutation({
    mutationFn: ({ title, content }: { title: string; content: string }) =>
      notesAPI.create(title, content),
    onSuccess: (newNote) => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setSelectedNote(newNote);
      setSummary(null);
      toast.success("Note created!");
    },
    onError: () => {
      toast.error("Failed to create note. Please try again.");
    },
  });

  const updateNoteMutation = useMutation({
    mutationFn: ({
      id,
      title,
      content,
    }: {
      id: string;
      title: string;
      content: string;
    }) => notesAPI.update(id, title, content),
    onSuccess: (updatedNote) => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setSelectedNote(updatedNote);
    },
    onError: () => {
      toast.error("Failed to update note. Please try again.");
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) => notesAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setSelectedNote(null);
      setSummary(null);
    },
    onError: () => {
      toast.error("Failed to delete note. Please try again.");
    },
  });

  const summarizeMutation = useMutation({
    mutationFn: (id: string) => notesAPI.summarize(id),
    onSuccess: (data) => {
      setSummary(data.summary);
    },
    onError: () => {
      toast.error("Failed to generate summary. Please try again.");
    },
  });

  const generateTagsMutation = useMutation({
    mutationFn: (id: string) => notesAPI.generateTags(id),
    onSuccess: (updatedNote) => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setSelectedNote(updatedNote);
      toast.success("Tags generated!");
    },
    onError: () => {
      toast.error("Failed to generate tags. Please try again.");
    },
  });

  const togglePinMutation = useMutation({
    mutationFn: (id: string) => notesAPI.togglePin(id),
    onSuccess: (updatedNote) => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      if (selectedNote?.id === updatedNote.id) {
        setSelectedNote(updatedNote);
      }
      toast.success(updatedNote.isPinned ? "Note pinned!" : "Note unpinned!");
    },
    onError: () => {
      toast.error("Failed to toggle pin.");
    },
  });

  const chatMutation = useMutation({
    mutationFn: ({
      noteId,
      message,
      history,
    }: {
      noteId: string;
      message: string;
      history: ChatMessage[];
    }) => notesAPI.chat(noteId, message, history),
  });

  const createCheckpointMutation = useMutation({
    mutationFn: ({ id, label }: { id: string; label?: string }) =>
      notesAPI.createCheckpoint(id, label),
    onSuccess: () => {
      refetchCheckpoints();
      toast.success("Checkpoint created!");
    },
    onError: () => {
      toast.error("Failed to create checkpoint.");
    },
  });

  const restoreCheckpointMutation = useMutation({
    mutationFn: ({
      noteId,
      checkpointId,
    }: {
      noteId: string;
      checkpointId: string;
    }) => notesAPI.restoreCheckpoint(noteId, checkpointId),
    onSuccess: (restoredNote) => {
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      setSelectedNote(restoredNote);
      toast.success("Checkpoint restored!");
    },
    onError: () => {
      toast.error("Failed to restore checkpoint.");
    },
  });

  const deleteCheckpointMutation = useMutation({
    mutationFn: ({
      noteId,
      checkpointId,
    }: {
      noteId: string;
      checkpointId: string;
    }) => notesAPI.deleteCheckpoint(noteId, checkpointId),
    onSuccess: () => {
      refetchCheckpoints();
      toast.success("Checkpoint deleted!");
    },
    onError: () => {
      toast.error("Failed to delete checkpoint.");
    },
  });

  useEffect(() => {
    setSummary(null);
  }, [selectedNote?.id]);

  useEffect(() => {
    if (selectedNote && !selectedNote.id.startsWith("temp-")) {
      const saved = chatHistoryRef.current.get(selectedNote.id);
      setChatMessages(saved || []);
    } else {
      setChatMessages([]);
    }
  }, [selectedNote?.id]);

  const handleNewNote = () => {
    if (selectedNote?.id?.startsWith("temp-")) return;
    const newNote: Note = {
      id: "temp-" + Date.now(),
      title: "New Note",
      content: "# Welcome to your new note\n\nStart writing here...",
      tags: [],
      isPinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: "temp",
    };
    setSelectedNote(newNote);
    setSummary(null);
  };

  const handleNoteSelect = (note: Note) => {
    setSelectedNote(note);
    setSummary(null);
  };

  const handleSave = async (title: string, content: string) => {
    if (!selectedNote) return;

    const isTitleEmpty = !title.trim();
    const isContentEmpty = !content.trim();

    if (isTitleEmpty && isContentEmpty) {
      if (!selectedNote.id.startsWith("temp-")) {
        await deleteNoteMutation.mutateAsync(selectedNote.id);
      }
    }

    try {
      if (selectedNote.id.startsWith("temp-")) {
        await createNoteMutation.mutateAsync({ title, content });
      } else {
        await updateNoteMutation.mutateAsync({
          id: selectedNote.id,
          title,
          content,
        });
      }
      toast.success("Note saved successfully!");
    } catch (error) {
      toast.error("Failed to save note. Please try again.");
    }
  };

  const handleDelete = async () => {
    if (!selectedNote || selectedNote.id.startsWith("temp-")) return;
    await deleteNoteMutation.mutateAsync(selectedNote.id);
  };

  const handleSummarize = async () => {
    if (!selectedNote || selectedNote.id.startsWith("temp-")) {
      toast.error("Please save the note before summarizing.");
      return;
    }
    await summarizeMutation.mutateAsync(selectedNote.id);
  };

  const handleGenerateTags = async () => {
    if (!selectedNote || selectedNote.id.startsWith("temp-")) {
      toast.error("Please save the note before generating tags.");
      return;
    }
    await generateTagsMutation.mutateAsync(selectedNote.id);
  };

  const handleTogglePin = async (id: string) => {
    await togglePinMutation.mutateAsync(id);
  };

  const handleSendChatMessage = async (message: string) => {
    if (!selectedNote || selectedNote.id.startsWith("temp-")) {
      toast.error("Please save the note before chatting.");
      return;
    }

    const userMsg: ChatMessage = { role: "user", content: message };
    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(updatedMessages);
    chatHistoryRef.current.set(selectedNote.id, updatedMessages);

    try {
      const data = await chatMutation.mutateAsync({
        noteId: selectedNote.id,
        message,
        history: chatMessages,
      });
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: data.reply,
      };
      const withReply = [...updatedMessages, assistantMsg];
      setChatMessages(withReply);
      chatHistoryRef.current.set(selectedNote.id, withReply);
    } catch {
      toast.error("Failed to get AI response.");
      setChatMessages(chatMessages);
      chatHistoryRef.current.set(selectedNote.id, chatMessages);
    }
  };

  const handleClearChat = () => {
    setChatMessages([]);
    if (selectedNote) {
      chatHistoryRef.current.delete(selectedNote.id);
    }
  };

  const handleCreateCheckpoint = async (label?: string) => {
    if (!selectedNote || selectedNote.id.startsWith("temp-")) {
      toast.error("Please save the note before creating a checkpoint.");
      return;
    }
    await createCheckpointMutation.mutateAsync({
      id: selectedNote.id,
      label,
    });
  };

  const handleRestoreCheckpoint = async (checkpointId: string) => {
    if (!selectedNote) return;
    await restoreCheckpointMutation.mutateAsync({
      noteId: selectedNote.id,
      checkpointId,
    });
  };

  const handleDeleteCheckpoint = async (checkpointId: string) => {
    if (!selectedNote) return;
    await deleteCheckpointMutation.mutateAsync({
      noteId: selectedNote.id,
      checkpointId,
    });
  };

  const toggleSidebarCollapse = () => setSidebarCollapsed((prev) => !prev);

  if (isLoading || !notes) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your notes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-white">
      <NotesSidebar
        notes={notes}
        selectedNoteId={selectedNote?.id || null}
        onNoteSelect={handleNoteSelect}
        onNewNote={handleNewNote}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        onTogglePin={handleTogglePin}
      />
      <NoteEditor
        note={selectedNote}
        onSave={handleSave}
        onDelete={handleDelete}
        onSummarize={handleSummarize}
        summary={summary}
        isSummaryLoading={summarizeMutation.isPending}
        isSaving={createNoteMutation.isPending || updateNoteMutation.isPending}
        onGenerateTags={handleGenerateTags}
        isGeneratingTags={generateTagsMutation.isPending}
        checkpoints={checkpoints}
        onCreateCheckpoint={handleCreateCheckpoint}
        onRestoreCheckpoint={handleRestoreCheckpoint}
        onDeleteCheckpoint={handleDeleteCheckpoint}
        isCheckpointLoading={
          createCheckpointMutation.isPending ||
          restoreCheckpointMutation.isPending
        }
        chatMessages={chatMessages}
        onSendChatMessage={handleSendChatMessage}
        isChatLoading={chatMutation.isPending}
        onClearChat={handleClearChat}
      />
    </div>
  );
};
