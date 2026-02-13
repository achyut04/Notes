import React from "react";
import {
  Plus,
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
  Pin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Note } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface NotesSidebarProps {
  notes: Note[];
  selectedNoteId: string | null;
  onNoteSelect: (note: Note) => void;
  onNewNote: () => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePin: (id: string) => void;
}

export const NotesSidebar: React.FC<NotesSidebarProps> = ({
  notes,
  selectedNoteId,
  onNoteSelect,
  onNewNote,
  searchTerm,
  onSearchChange,
  isCollapsed,
  onToggleCollapse,
  onTogglePin,
}) => {
  const { logout, user } = useAuth();

  const notesArray = Array.isArray(notes) ? notes : [];

  const filteredNotes = notesArray.filter(
    (note) =>
      note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      note.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (note.tags &&
        note.tags.some((tag) =>
          tag.toLowerCase().includes(searchTerm.toLowerCase()),
        )),
  );

  const pinnedNotes = filteredNotes.filter((n) => n.isPinned);
  const unpinnedNotes = filteredNotes.filter((n) => !n.isPinned);

  const renderNoteCard = (note: Note) => (
    <div
      key={note.id}
      onClick={() => onNoteSelect(note)}
      className={`${
        isCollapsed ? "p-2" : "p-3"
      } rounded-lg cursor-pointer transition-colors group/card ${
        selectedNoteId === note.id
          ? "bg-blue-100 border border-blue-200"
          : "hover:bg-white hover:shadow-sm border border-transparent"
      }`}
      title={isCollapsed ? note.title : ""}
    >
      {isCollapsed ? (
        <div className="flex items-center justify-center">
          <FileText className="h-4 w-4 text-gray-600" />
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-1">
            <h3 className="font-medium text-sm text-gray-900 mb-1 truncate flex-1">
              {note.title || "Untitled Note"}
            </h3>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(note.id);
              }}
              className={`flex-shrink-0 p-0.5 rounded transition-all ${
                note.isPinned
                  ? "text-blue-600 opacity-100"
                  : "text-gray-400 opacity-0 group-hover/card:opacity-100 hover:text-blue-600"
              }`}
              title={note.isPinned ? "Unpin note" : "Pin note"}
            >
              <Pin
                className={`h-3.5 w-3.5 ${note.isPinned ? "fill-current" : ""}`}
              />
            </button>
          </div>
          <p className="text-xs text-gray-600 line-clamp-2">
            {note.content.slice(0, 100)}...
          </p>
          {note.tags && note.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {note.tags.slice(0, 3).map((tag, i) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 h-4 bg-blue-50 text-blue-600 border-blue-100"
                >
                  {tag}
                </Badge>
              ))}
              {note.tags.length > 3 && (
                <span className="text-[10px] text-gray-400">
                  +{note.tags.length - 3}
                </span>
              )}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-1.5">
            {new Date(note.updatedAt).toLocaleDateString()}
          </p>
        </>
      )}
    </div>
  );

  return (
    <div
      className={`${
        isCollapsed ? "w-16" : "w-80"
      } bg-gray-50 border-r border-gray-200 flex flex-col h-full transition-all duration-300 ease-in-out relative group`}
      onMouseEnter={() => isCollapsed && onToggleCollapse()}
      onMouseLeave={() => !isCollapsed && selectedNoteId && onToggleCollapse()}
    >
      <Button
        onClick={onToggleCollapse}
        variant="ghost"
        size="sm"
        className="absolute top-4 -right-3 z-10 bg-white border border-gray-200 rounded-full shadow-sm h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {isCollapsed ? (
          <ChevronRight className="h-3 w-3" />
        ) : (
          <ChevronLeft className="h-3 w-3" />
        )}
      </Button>

      <div className="p-4 border-b border-gray-200">
        {!isCollapsed && (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Notes</h2>
              <Button
                onClick={logout}
                variant="ghost"
                size="sm"
                className="text-gray-600 hover:text-gray-900"
              >
                Logout
              </Button>
            </div>
            <div className="flex items-center gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search notes..."
                  value={searchTerm}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </>
        )}

        <Button
          onClick={onNewNote}
          className={`${isCollapsed ? "w-8 h-8 p-0" : "w-full"} transition-all`}
          size="sm"
          title={isCollapsed ? "New Note" : ""}
        >
          <Plus className="h-4 w-4 mr-2" />
          {!isCollapsed && "New Note"}
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {filteredNotes.length === 0 && !isCollapsed ? (
            <div className="text-center py-8 text-gray-500">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">
                {searchTerm ? "No notes found" : "No notes yet"}
              </p>
              {!searchTerm && (
                <p className="text-xs mt-1">
                  Create your first note to get started
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              {pinnedNotes.length > 0 && !isCollapsed && (
                <div className="mb-1">
                  <p className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold px-2 py-1 flex items-center gap-1">
                    <Pin className="h-3 w-3" />
                    Pinned
                  </p>
                  {pinnedNotes.map(renderNoteCard)}
                </div>
              )}

              {pinnedNotes.length > 0 &&
                unpinnedNotes.length > 0 &&
                !isCollapsed && (
                  <p className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold px-2 py-1 mt-2">
                    All Notes
                  </p>
                )}
              {unpinnedNotes.map(renderNoteCard)}
            </div>
          )}
        </div>
      </ScrollArea>

      {!isCollapsed && (
        <div className="p-4 border-t border-gray-200">
          <p className="text-xs text-gray-600 truncate">
            Signed in as {user?.email}
          </p>
        </div>
      )}
    </div>
  );
};
