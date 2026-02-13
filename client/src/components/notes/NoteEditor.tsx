import type React from "react";
import { useState, useEffect, useCallback, useRef } from "react";
import MDEditor from "@uiw/react-md-editor";
import { RichTextEditor } from "./RichTextEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Eye,
  Brain,
  X,
  Tags,
  RefreshCw,
  History,
  Save,
  RotateCcw,
  Trash2,
  MessageCircle,
  Send,
  User,
  Bot,
} from "lucide-react";
import type { Note, NoteCheckpoint, ChatMessage } from "@/lib/api";
import { toast } from "sonner";

interface NoteEditorProps {
  note: Note | null;
  onSave: (title: string, content: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onSummarize: () => Promise<void>;
  summary: string | null;
  isSummaryLoading: boolean;
  isSaving: boolean;
  onGenerateTags: () => Promise<void>;
  isGeneratingTags: boolean;
  checkpoints: NoteCheckpoint[];
  onCreateCheckpoint: (label?: string) => Promise<void>;
  onRestoreCheckpoint: (checkpointId: string) => Promise<void>;
  onDeleteCheckpoint: (checkpointId: string) => Promise<void>;
  isCheckpointLoading: boolean;
  chatMessages: ChatMessage[];
  onSendChatMessage: (message: string) => Promise<void>;
  isChatLoading: boolean;
  onClearChat: () => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  onSave,
  onDelete,
  onSummarize,
  summary,
  isSummaryLoading,
  isSaving,
  onGenerateTags,
  isGeneratingTags,
  checkpoints,
  onCreateCheckpoint,
  onRestoreCheckpoint,
  onDeleteCheckpoint,
  isCheckpointLoading,
  chatMessages,
  onSendChatMessage,
  isChatLoading,
  onClearChat,
}) => {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [activeTab, setActiveTab] = useState("preview");
  const [checkpointLabel, setCheckpointLabel] = useState("");
  const [chatInput, setChatInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<{ title: string; content: string }>({
    title: "",
    content: "",
  });
  const [editorMode, setEditorMode] = useState<"markdown" | "rich-text">(
    "rich-text",
  );

  const isActivelyEditingRef = useRef(false);
  const activeEditingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const markAsActivelyEditing = useCallback(() => {
    isActivelyEditingRef.current = true;

    if (activeEditingTimeoutRef.current) {
      clearTimeout(activeEditingTimeoutRef.current);
    }

    activeEditingTimeoutRef.current = setTimeout(() => {
      isActivelyEditingRef.current = false;
    }, 2000);
  }, []);

  useEffect(() => {
    if (note && !isActivelyEditingRef.current) {
      const isDifferentNote =
        !lastSavedRef.current ||
        (note.id !== lastSavedRef.current.title &&
          note.id !== lastSavedRef.current.content);

      if (isDifferentNote || (title === "" && content === "")) {
        setTitle(note.title);
        setContent(note.content);
        lastSavedRef.current = {
          title: note.title,
          content: note.content,
        };
      }
    } else if (!note) {
      setTitle("");
      setContent("");
      lastSavedRef.current = { title: "", content: "" };
      isActivelyEditingRef.current = false;
    }
  }, [note, title, content]);

  const performSave = useCallback(
    async (titleToSave: string, contentToSave: string) => {
      if (!note) return;
      if (!titleToSave.trim() && !contentToSave.trim()) {
        if (!note.id.startsWith("temp-")) {
          try {
            await onDelete();
            toast.success("Empty note deleted");
          } catch (error) {
            toast.error("Failed to delete note");
          }
        }
        return;
      }
      if (
        titleToSave === lastSavedRef.current.title &&
        contentToSave === lastSavedRef.current.content
      ) {
        return;
      }

      try {
        await onSave(titleToSave, contentToSave);
        lastSavedRef.current = { title: titleToSave, content: contentToSave };

        setTimeout(() => {
          isActivelyEditingRef.current = false;
        }, 500);
      } catch (error) {
        toast.error("Failed to auto-save note");
      }
    },
    [note, onSave, onDelete],
  );

  useEffect(() => {
    if (summary) {
      setShowSidePanel(true);
      setActiveTab("summary");
    }
  }, [summary]);

  const debouncedSave = useCallback(
    (titleToSave: string, contentToSave: string) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      saveTimeoutRef.current = setTimeout(() => {
        performSave(titleToSave, contentToSave);
      }, 800);
    },
    [performSave],
  );

  const handleTitleChange = (newTitle: string) => {
    markAsActivelyEditing();
    setTitle(newTitle);
    debouncedSave(newTitle, content);
  };

  const handleContentChange = (newContent: string | undefined) => {
    markAsActivelyEditing();
    const contentValue = newContent || "";
    setContent(contentValue);
    debouncedSave(title, contentValue);
  };

  const handleSummarize = async () => {
    await onSummarize();
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleSendChat = async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput("");
    await onSendChatMessage(msg);
  };

  const toggleSidePanel = () => {
    setShowSidePanel(!showSidePanel);
  };

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (activeEditingTimeoutRef.current) {
        clearTimeout(activeEditingTimeoutRef.current);
      }
    };
  }, []);

  if (!note) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="text-center text-gray-500">
          <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">No note selected</h3>
          <p className="text-sm">
            Select a note from the sidebar or create a new one
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-20 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <Input
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note title..."
            className="text-2xl font-bold border-none p-0 focus:ring-0 focus:outline-none bg-transparent max-w-2xl text-gray-900"
          />

          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                setShowSidePanel(true);
                setActiveTab("chat");
              }}
              variant="outline"
              size="sm"
              className="bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700"
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              AI Chat
            </Button>
            <Button
              onClick={handleSummarize}
              variant="outline"
              size="sm"
              disabled={isSummaryLoading}
              className="bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
            >
              <Brain className="h-4 w-4 mr-2" />
              {isSummaryLoading ? "Generating..." : "Summary"}
            </Button>
            <Button
              onClick={() => {
                setShowSidePanel(true);
                setActiveTab("checkpoints");
              }}
              variant="outline"
              size="sm"
              className="bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700"
            >
              <History className="h-4 w-4 mr-2" />
              Checkpoints
            </Button>
            <Button
              onClick={toggleSidePanel}
              variant="outline"
              size="sm"
              className="bg-gray-50 hover:bg-gray-100"
            >
              <Eye className="h-4 w-4 mr-2" />
              {showSidePanel ? "Hide" : "Panel"}
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3 min-h-[28px]">
          <Tags className="h-4 w-4 text-gray-400 flex-shrink-0" />
          {note?.tags && note.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {note.tags.map((tag, index) => (
                <Badge
                  key={index}
                  variant="secondary"
                  className="text-xs bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-xs text-gray-400 italic">
              No tags yet — click the button to generate tags
            </span>
          )}
          <Button
            onClick={onGenerateTags}
            variant="ghost"
            size="sm"
            disabled={isGeneratingTags || note?.id?.startsWith("temp-")}
            className="ml-auto h-7 px-2 text-gray-500 hover:text-blue-600"
            title="Regenerate tags"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isGeneratingTags ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={editorMode === "rich-text" ? "default" : "outline"}
              onClick={() => setEditorMode("rich-text")}
              className={
                editorMode === "rich-text"
                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                  : ""
              }
            >
              Rich Text
            </Button>
            <Button
              size="sm"
              variant={editorMode === "markdown" ? "default" : "outline"}
              onClick={() => setEditorMode("markdown")}
              className={
                editorMode === "markdown"
                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                  : ""
              }
            >
              Markdown
            </Button>
          </div>

          {isSaving && (
            <div className="flex items-center text-sm text-gray-500">
              <svg
                className="animate-spin h-4 w-4 mr-2 text-blue-600"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8H4z"
                />
              </svg>
              Saving changes...
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        <div
          className={`${
            showSidePanel ? "w-1/2" : "w-full"
          } transition-all duration-300 flex flex-col overflow-hidden`}
          style={{ minWidth: showSidePanel ? "50%" : "100%" }}
        >
          {editorMode === "markdown" ? (
            <div className="flex-1 overflow-hidden">
              <MDEditor
                value={content}
                onChange={(val) => handleContentChange(val || "")}
                height="100%"
                preview="edit"
                hideToolbar={false}
                data-color-mode="light"
              />
            </div>
          ) : (
            <RichTextEditor content={content} onChange={handleContentChange} />
          )}
        </div>

        {showSidePanel && (
          <>
            <Separator orientation="vertical" className="flex-shrink-0" />
            <div
              className="w-1/2 bg-gray-50 flex flex-col overflow-hidden"
              style={{ minWidth: "50%" }}
            >
              <div className="p-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0 bg-gray-50">
                <h3 className="font-semibold text-gray-900">Panel</h3>
                <Button
                  onClick={() => setShowSidePanel(false)}
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="flex-1 flex flex-col overflow-hidden"
              >
                <TabsList className="grid w-full grid-cols-4 m-4 mb-2 flex-shrink-0">
                  <TabsTrigger
                    value="preview"
                    className="flex items-center gap-1 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </TabsTrigger>
                  <TabsTrigger
                    value="chat"
                    className="flex items-center gap-1 text-xs"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat
                  </TabsTrigger>
                  <TabsTrigger
                    value="summary"
                    className="flex items-center gap-1 text-xs"
                  >
                    <Brain className="h-3.5 w-3.5" />
                    Summary
                  </TabsTrigger>
                  <TabsTrigger
                    value="checkpoints"
                    className="flex items-center gap-1 text-xs"
                  >
                    <History className="h-3.5 w-3.5" />
                    History
                  </TabsTrigger>
                </TabsList>

                <TabsContent
                  value="preview"
                  className="flex-1 mx-4 mb-4 overflow-hidden"
                >
                  <Card className="h-full flex flex-col">
                    <CardHeader className="pb-3 flex-shrink-0">
                      <h4 className="text-sm font-semibold text-gray-900">
                        Live Preview
                      </h4>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto p-6 pt-0">
                      <div className="prose prose-sm max-w-none">
                        <MDEditor.Markdown source={content} />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="chat"
                  className="flex-1 mx-4 mb-4 overflow-hidden"
                >
                  <Card className="h-full flex flex-col">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between flex-shrink-0">
                      <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 text-purple-600" />
                        Chat about this note
                      </h4>
                      {chatMessages.length > 0 && (
                        <Button
                          onClick={onClearChat}
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-gray-500 hover:text-gray-700"
                        >
                          Clear
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col overflow-hidden p-4 pt-0">
                      <div className="flex-1 overflow-auto mb-3 space-y-3">
                        {chatMessages.length === 0 ? (
                          <div className="text-center text-gray-500 py-6">
                            <Bot className="h-10 w-10 mx-auto mb-2 opacity-50 text-purple-400" />
                            <p className="text-sm font-medium">
                              Ask anything about this note
                            </p>
                            <div className="mt-3 space-y-1.5">
                              {[
                                "Summarize the key points",
                                "What are the action items?",
                                "Explain this in simpler terms",
                                "Suggest improvements",
                              ].map((suggestion) => (
                                <button
                                  key={suggestion}
                                  onClick={() => {
                                    setChatInput(suggestion);
                                  }}
                                  className="block w-full text-xs text-left px-3 py-1.5 rounded-md bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors"
                                >
                                  {suggestion}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          chatMessages.map((msg, i) => (
                            <div
                              key={i}
                              className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                              {msg.role === "assistant" && (
                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center mt-0.5">
                                  <Bot className="h-3.5 w-3.5 text-purple-600" />
                                </div>
                              )}
                              <div
                                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                                  msg.role === "user"
                                    ? "bg-blue-600 text-white"
                                    : "bg-gray-100 text-gray-800"
                                }`}
                              >
                                <p className="whitespace-pre-wrap leading-relaxed">
                                  {msg.content}
                                </p>
                              </div>
                              {msg.role === "user" && (
                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mt-0.5">
                                  <User className="h-3.5 w-3.5 text-blue-600" />
                                </div>
                              )}
                            </div>
                          ))
                        )}
                        {isChatLoading && (
                          <div className="flex gap-2 items-start">
                            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center">
                              <Bot className="h-3.5 w-3.5 text-purple-600" />
                            </div>
                            <div className="bg-gray-100 rounded-lg px-3 py-2">
                              <div className="flex items-center gap-1">
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]"></div>
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]"></div>
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]"></div>
                              </div>
                            </div>
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Ask about this note..."
                          className="text-sm"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSendChat();
                            }
                          }}
                          disabled={
                            isChatLoading || note?.id?.startsWith("temp-")
                          }
                        />
                        <Button
                          onClick={handleSendChat}
                          size="sm"
                          disabled={
                            isChatLoading ||
                            !chatInput.trim() ||
                            note?.id?.startsWith("temp-")
                          }
                          className="bg-purple-600 hover:bg-purple-700 text-white h-9 px-3"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="summary"
                  className="flex-1 mx-4 mb-4 overflow-hidden"
                >
                  <Card className="h-full flex flex-col">
                    <CardHeader className="pb-3 flex flex-row items-center justify-between flex-shrink-0">
                      <h4 className="text-sm font-semibold text-gray-900">
                        AI Summary
                      </h4>
                      {!summary && (
                        <Button
                          onClick={handleSummarize}
                          variant="outline"
                          size="sm"
                          disabled={isSummaryLoading}
                        >
                          {isSummaryLoading ? "Generating..." : "Generate"}
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto p-6 pt-0">
                      {isSummaryLoading ? (
                        <div className="flex items-center justify-center h-32">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                        </div>
                      ) : summary ? (
                        <div className="space-y-3">
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {summary}
                          </p>
                          <Button
                            onClick={handleSummarize}
                            variant="outline"
                            size="sm"
                            className="w-full"
                          >
                            Regenerate Summary
                          </Button>
                        </div>
                      ) : (
                        <div className="text-center text-gray-500 py-8">
                          <Brain className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No summary available</p>
                          <p className="text-xs mt-1">
                            Save your note and click generate to create an AI
                            summary
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="checkpoints"
                  className="flex-1 mx-4 mb-4 overflow-hidden"
                >
                  <Card className="h-full flex flex-col">
                    <CardHeader className="pb-3 flex-shrink-0">
                      <h4 className="text-sm font-semibold text-gray-900">
                        Version History
                      </h4>
                      <p className="text-xs text-gray-500 mt-1">
                        Save snapshots of your note and restore anytime
                      </p>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto p-4 pt-0">
                      <div className="flex items-center gap-2 mb-4 p-3 bg-amber-50 rounded-lg border border-amber-200">
                        <Input
                          placeholder="Checkpoint label (optional)..."
                          value={checkpointLabel}
                          onChange={(e) => setCheckpointLabel(e.target.value)}
                          className="text-sm h-8 bg-white"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              onCreateCheckpoint(
                                checkpointLabel.trim() || undefined,
                              );
                              setCheckpointLabel("");
                            }
                          }}
                        />
                        <Button
                          onClick={() => {
                            onCreateCheckpoint(
                              checkpointLabel.trim() || undefined,
                            );
                            setCheckpointLabel("");
                          }}
                          size="sm"
                          disabled={
                            isCheckpointLoading || note?.id?.startsWith("temp-")
                          }
                          className="bg-amber-600 hover:bg-amber-700 text-white flex-shrink-0 h-8"
                        >
                          <Save className="h-3.5 w-3.5 mr-1" />
                          Save
                        </Button>
                      </div>

                      {checkpoints.length === 0 ? (
                        <div className="text-center text-gray-500 py-8">
                          <History className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No checkpoints yet</p>
                          <p className="text-xs mt-1">
                            Create a checkpoint to save the current state of
                            your note
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {checkpoints.map((cp) => (
                            <div
                              key={cp.id}
                              className="p-3 bg-white rounded-lg border border-gray-200 hover:border-amber-300 hover:shadow-sm transition-all"
                            >
                              <div className="flex items-start justify-between mb-1.5">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-gray-900 truncate">
                                    {cp.label || "Unnamed checkpoint"}
                                  </p>
                                  <p className="text-xs text-gray-400 mt-0.5">
                                    {new Date(cp.createdAt).toLocaleString()}
                                  </p>
                                </div>
                              </div>
                              <p className="text-xs text-gray-500 mb-2 line-clamp-2">
                                {cp.title} — {cp.content.slice(0, 80)}
                                {cp.content.length > 80 ? "..." : ""}
                              </p>
                              {cp.tags && cp.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mb-2">
                                  {cp.tags.map((tag, i) => (
                                    <Badge
                                      key={i}
                                      variant="secondary"
                                      className="text-[10px] px-1.5 py-0 bg-gray-100 text-gray-600"
                                    >
                                      {tag}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Button
                                  onClick={() => onRestoreCheckpoint(cp.id)}
                                  variant="outline"
                                  size="sm"
                                  disabled={isCheckpointLoading}
                                  className="h-7 text-xs bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700"
                                >
                                  <RotateCcw className="h-3 w-3 mr-1" />
                                  Restore
                                </Button>
                                <Button
                                  onClick={() => onDeleteCheckpoint(cp.id)}
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-red-500 hover:text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  Delete
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
