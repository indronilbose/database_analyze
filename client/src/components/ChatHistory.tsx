import { Input } from '@/components/ui/input';
import { axiosInstance, useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MoreHorizontal, Pencil, Trash, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTheme } from './ui/themeProvider';

interface ChatItem {
  id: string;
  title: string;
  timestamp?: string;
  chatType?: string;
}

interface ChatHistoryProps {
  chats?: ChatItem[];
  onSelectChat?: (chatId: string, chatType?: string) => void;
  className?: string;
  activeChatId?: string;
}

export const ChatHistory: React.FC<ChatHistoryProps> = ({ chats = [], onSelectChat, className = '', activeChatId }) => {
  const { user } = useAuth();
  const API_URL = import.meta.env.VITE_API_AUTH_URL;
  const PAGE_SIZE = 10;
  const sentinelRef = useRef<HTMLLIElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const hasScrolledRef = useRef(false);
  const [openMenuChatId, setOpenMenuChatId] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [hoveredChatId, setHoveredChatId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { theme } = useTheme();

  const fetchChats = async ({ pageParam = 1 }: { pageParam?: number }) => {
    if (!user?.id) throw new Error("User not authenticated");
    const payload = {
      user_id: user.id,
      page: pageParam,
      page_size: PAGE_SIZE,
    };

    if (pageParam > 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    const response = await axiosInstance.post(`${API_URL}/chatlist`, payload);

    if (!response.data.status || !Array.isArray(response.data.chats)) return {
      chats: [],
      nextPage: null,
      totalPages: 1,
    };

    const backendChats = response.data.chats.map(
      (chat: { chat_id: string; header: string; chat_type: string; timestamp?: string }) => ({
        id: chat.chat_id,
        title: chat.header || `Chat ${chat.chat_id}`,
        chatType: chat.chat_type,
        timestamp: chat.timestamp,
      })
    );

    const totalPages = response.data.total_pages || 1;
    const nextPage = pageParam < totalPages ? pageParam + 1 : null;
    return { chats: backendChats, nextPage, totalPages };
  };

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, error, } = useInfiniteQuery({
    queryKey: ['userchat'],
    queryFn: fetchChats,
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: !!user?.id,
    refetchOnWindowFocus: false,
  });

  const allFetchedChats = data?.pages.flatMap((page) => page.chats) || [];
  const finalChats = chats.length > 0 ? chats : allFetchedChats;
  const sortedChats = [...finalChats].sort(
    (a, b) => new Date(b.timestamp ?? '1970-01-01').getTime() - new Date(a.timestamp ?? '1970-01-01').getTime()
  );

  useEffect(() => {
    if (!hasNextPage || !sentinelRef.current) return;

    const scrollableContent = document.querySelector('.scrollable-content');
    if (!scrollableContent) {
      console.log('Scrollable content element not found');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !isFetchingNextPage && hasScrolledRef.current) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, root: scrollableContent as Element }
    );

    observerRef.current = observer;
    observer.observe(sentinelRef.current);

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [hasNextPage, isFetchingNextPage]);

  const handleScroll = useCallback(() => {
    hasScrolledRef.current = true;
  }, []);

  useEffect(() => {
    const sidebarContent = document.querySelector('.scrollable-content');
    if (sidebarContent) {
      sidebarContent.addEventListener('scroll', handleScroll);
    } else {
      console.log('No element found with class .scrollable-content');
    }
    return () => {
      if (sidebarContent) sidebarContent.removeEventListener('scroll', handleScroll);
    };
  }, [handleScroll]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!(event.target instanceof HTMLElement)) return; // guard

      if (
        openMenuChatId &&
        !event.target.closest('.menu-button') &&
        !event.target.closest('.menu')
      ) {
        setOpenMenuChatId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenuChatId]);

  const handleRename = async (chatId: string, title: string) => {
    if (title.trim() === '' || title === sortedChats.find(c => c.id === chatId)?.title) {
      setEditingChatId(null);
      return;
    }

    try {
      setIsRenaming(true);
      await axiosInstance.post(`${API_URL}/chatlist/rename_chat`, {
        chat_id: chatId,
        chat_title: title,
      });
      await queryClient.invalidateQueries({ queryKey: ['userchat'] });
    } catch (err) {
      console.error('Error renaming chat:', err);
    } finally {
      setIsRenaming(false);
      setEditingChatId(null);
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    try {
      setIsDeleting(true);

      // First clear the active chat state and localStorage
      if (activeChatId === chatId) {
        localStorage.removeItem('activeChatId');
        localStorage.removeItem('chatId');

        // Clear parent selected chat state immediately
        onSelectChat?.('', '');

        // Navigate to clean state first
        navigate('/talksight', { replace: true });
      }

      // Then delete the chat from backend
      await axiosInstance.post(`${API_URL}/chatlist/delete_chat`, { chat_id: chatId });

      // Refresh the chat list and wait for it
      await queryClient.invalidateQueries({ queryKey: ['userchat'] });

      // Close modal ONLY after refresh
      setShowDeleteModal(null);

    } catch (err) {
      console.error('Error deleting chat:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const SkeletonChat = ({ index }: { index: number }) => {
    const widths = ['w-3/4', 'w-full', 'w-2/3', 'w-5/6', 'w-4/5'];
    const width = widths[index % widths.length];

    return (
      <li className="p-2">
        <div className={`${width} h-4 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse`} />
      </li>
    );
  };

  const renderSkeleton = (count: number) => (
    <ul className="space-y-2 flex-1">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonChat key={i} index={i} />
      ))}
    </ul>
  );

  // Get the chat title for the modal
  const getChatToDelete = () => {
    return sortedChats.find(chat => chat.id === showDeleteModal);
  };

  if (isLoading) {
    return (
      <div className={cn('flex flex-col h-full bg-sidebar text-sidebar-foreground p-2', className)}>
        <h2 className="text-sm font-semibold mb-2 px-2">Recent Chats</h2>
        {renderSkeleton(5)}
      </div>
    );
  }
  if (error) return <div className="p-2 text-sm text-red-600">{(error as Error).message}</div>;

  return (
    <>
      <div className={cn('flex flex-col h-full bg-sidebar text-sidebar-foreground p-2', className)}>
        <h2 className="text-sm font-semibold mb-2 px-2">Recent Chats</h2>
        {sortedChats.length === 0 ? (
          <div className="p-2 text-sm text-gray-500">No chats found</div>
        ) : (
          <ul className="space-y-1 flex-1">
            {sortedChats.map((chat) => (
              <li
                key={chat.id}
                className="relative group"
                onMouseEnter={() => setHoveredChatId(chat.id)}
                onMouseLeave={() => setHoveredChatId(null)}
              >
                <button
                  onClick={() => {
                    if (editingChatId !== chat.id) {
                      onSelectChat?.(chat.id, chat.chatType);
                    }
                  }}
                  className={cn(
                    'w-full text-left p-2 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors pr-8 flex items-center',
                    activeChatId === chat.id && 'border-l-4 border-blue-500 bg-gray-100 dark:bg-gray-700'
                  )}
                >
                  {editingChatId === chat.id ? (
                    <Input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleRename(chat.id, newTitle);
                        }
                      }}
                      onBlur={() => handleRename(chat.id, newTitle)}
                      disabled={isRenaming}
                      autoFocus
                    />
                  ) : (
                    <span className="truncate flex-1">{chat.title}</span>
                  )}
                </button>
                {isRenaming && editingChatId === chat.id && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                  </div>
                )}
                {/* Only show the three-dot menu for the hovered item */}
                {hoveredChatId === chat.id && !isRenaming && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuChatId(openMenuChatId === chat.id ? null : chat.id);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 transition-opacity menu-button text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                )}
                {openMenuChatId === chat.id && (
                  <div className="absolute right-0 top-full mt-1 z-10 w-48 bg-white dark:bg-gray-800 shadow-lg rounded-md overflow-hidden border border-gray-200 dark:border-gray-700 menu">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuChatId(null);
                        setEditingChatId(chat.id);
                        setNewTitle(chat.title);
                      }}
                      className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                    >
                      <Pencil className="w-4 h-4 mr-3" />
                      Rename
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuChatId(null);
                        setShowDeleteModal(chat.id);
                      }}
                      className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-100 dark:hover:bg-red-300"
                    >
                      <Trash className="w-4 h-4 mr-3" />
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
            {hasNextPage && (
              <li ref={sentinelRef} className="h-10">
                {isFetchingNextPage && renderSkeleton(3)}
              </li>
            )}
          </ul>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && getChatToDelete() && createPortal(
        <div
          className="fixed inset-0 flex items-center justify-center z-[9999] bg-black/50 backdrop-blur-sm p-4"
          onClick={() => !isDeleting && setShowDeleteModal(null)}
        >
          <div
            className="rounded-2xl p-6 w-full max-w-md shadow-2xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-medium">Delete chat?</h2>
              <button
                onClick={() => setShowDeleteModal(null)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                disabled={isDeleting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-6">
              <p className="text-gray-700 dark:text-gray-200 mb-2 break-words whitespace-normal">
                {" "}
                <span className="font-semibold">{getChatToDelete()?.title}</span>.
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
                Visit <span className="underline cursor-pointer">settings</span> to delete any
                memories saved during this chat.
              </p>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowDeleteModal(null)}
                className="px-4 py-2 rounded-lg font-medium bg-gray-200 hover:bg-gray-300 text-gray-800 dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-white transition-colors"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (showDeleteModal) handleDeleteChat(showDeleteModal);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium flex items-center justify-center min-w-[80px] transition-colors"
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Deleting...
                  </>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};