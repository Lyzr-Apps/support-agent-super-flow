import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import {
  MessageCircle,
  X,
  Send,
  Minimize2,
  Search,
  ChevronLeft,
  Loader2,
  Check,
  Circle
} from 'lucide-react'
import { cn } from '@/lib/utils'

// TypeScript interfaces from actual_test_response
interface AgentResult {
  answer: string;
  sources: any[];
  confidence: number;
  follow_up_suggestions: string[];
}

interface AgentResponse extends NormalizedAgentResponse {
  result: AgentResult;
}

interface Message {
  id: string;
  role: 'user' | 'agent';
  content: string;
  timestamp: Date;
  sources?: any[];
  followUpSuggestions?: string[];
}

interface Conversation {
  id: string;
  title: string;
  lastMessage: string;
  timestamp: Date;
  messages: Message[];
  unread: boolean;
}

// Agent configuration
const AGENT_ID = "697b082923e56dc88c1ffba7";
const AGENT_NAME = "Customer Support Agent";

// Chat Widget Button Component
function ChatWidgetButton({ onClick, hasNewMessages }: { onClick: () => void; hasNewMessages: boolean }) {
  return (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        onClick={onClick}
        className={cn(
          "relative w-16 h-16 rounded-full bg-blue-600 hover:bg-blue-700 shadow-lg transition-all duration-200 flex items-center justify-center group",
          hasNewMessages && "animate-pulse"
        )}
      >
        <MessageCircle className="w-7 h-7 text-white" />
        {hasNewMessages && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white" />
        )}
      </button>
    </div>
  );
}

// Typing Indicator Component
function TypingIndicator() {
  return (
    <div className="flex items-center space-x-2 px-4 py-3 bg-gray-100 rounded-2xl rounded-bl-sm max-w-[80px]">
      <div className="flex space-x-1">
        <Circle className="w-2 h-2 fill-gray-400 text-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
        <Circle className="w-2 h-2 fill-gray-400 text-gray-400 animate-bounce" style={{ animationDelay: '150ms' }} />
        <Circle className="w-2 h-2 fill-gray-400 text-gray-400 animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}

// Message Bubble Component
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className={cn("flex w-full mb-4", isUser ? "justify-end" : "justify-start")}>
      <div className={cn("flex gap-2 max-w-[85%]", isUser && "flex-row-reverse")}>
        {!isUser && (
          <Avatar className="w-8 h-8 flex-shrink-0">
            <AvatarFallback className="bg-blue-600 text-white text-xs">CS</AvatarFallback>
          </Avatar>
        )}
        <div className="flex flex-col gap-1">
          <div
            className={cn(
              "px-4 py-3 rounded-2xl",
              isUser
                ? "bg-blue-600 text-white rounded-br-sm"
                : "bg-gray-100 text-gray-900 rounded-bl-sm"
            )}
          >
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          </div>
          <span className={cn("text-xs text-gray-500 px-2", isUser && "text-right")}>
            {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </div>
  );
}

// Quick Action Chips Component
function QuickActionChips({ suggestions, onSelect }: { suggestions: string[]; onSelect: (text: string) => void }) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="px-4 pb-3">
      <p className="text-xs text-gray-500 mb-2">Suggested questions:</p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, index) => (
          <button
            key={index}
            onClick={() => onSelect(suggestion)}
            className="px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-full hover:border-blue-600 hover:text-blue-600 transition-colors"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}

// Chat Interface Component
function ChatInterface({
  onClose,
  onMinimize,
  onShowHistory,
  currentConversation,
  onSendMessage
}: {
  onClose: () => void;
  onMinimize: () => void;
  onShowHistory: () => void;
  currentConversation: Conversation;
  onSendMessage: (message: string) => void;
}) {
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentConversation.messages, isTyping]);

  const handleSend = () => {
    if (!inputValue.trim()) return;
    onSendMessage(inputValue);
    setInputValue('');
    setIsTyping(true);

    // Simulate typing indicator for better UX
    setTimeout(() => setIsTyping(false), 500);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickAction = (suggestion: string) => {
    setInputValue(suggestion);
  };

  // Get latest follow-up suggestions from the last agent message
  const latestSuggestions = currentConversation.messages
    .filter(m => m.role === 'agent' && m.followUpSuggestions)
    .slice(-1)[0]?.followUpSuggestions || [];

  return (
    <Card className="fixed bottom-6 right-6 w-[400px] h-[650px] shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="flex items-center gap-3">
          <button
            onClick={onShowHistory}
            className="text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <Avatar className="w-10 h-10">
            <AvatarFallback className="bg-white text-blue-600 font-semibold">CS</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h3 className="font-semibold text-white text-sm">{AGENT_NAME}</h3>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-green-400 rounded-full" />
              <span className="text-xs text-white/90">Online</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onMinimize}
            className="text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </CardHeader>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          {currentConversation.messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {isTyping && (
            <div className="flex justify-start mb-4">
              <div className="flex gap-2">
                <Avatar className="w-8 h-8 flex-shrink-0">
                  <AvatarFallback className="bg-blue-600 text-white text-xs">CS</AvatarFallback>
                </Avatar>
                <TypingIndicator />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Quick Actions */}
      {latestSuggestions.length > 0 && (
        <>
          <Separator />
          <QuickActionChips suggestions={latestSuggestions} onSelect={handleQuickAction} />
        </>
      )}

      {/* Input Area */}
      <div className="p-4 border-t bg-gray-50">
        <div className="flex gap-2">
          <Textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Type your question..."
            className="min-h-[44px] max-h-[120px] resize-none bg-white"
            rows={1}
          />
          <Button
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="bg-blue-600 hover:bg-blue-700 h-[44px] px-4"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

// Chat History Panel Component
function ChatHistoryPanel({
  conversations,
  onSelectConversation,
  onBack,
  currentConversationId
}: {
  conversations: Conversation[];
  onSelectConversation: (id: string) => void;
  onBack: () => void;
  currentConversationId: string;
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card className="fixed bottom-6 right-6 w-[400px] h-[650px] shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <CardHeader className="p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <h3 className="font-semibold text-white">Conversations</h3>
        </div>
        <div className="mt-3 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="pl-9 bg-white/90 border-white/20 focus:bg-white"
          />
        </div>
      </CardHeader>

      {/* Conversation List */}
      <ScrollArea className="flex-1">
        <div className="divide-y">
          {filteredConversations.map((conversation) => (
            <button
              key={conversation.id}
              onClick={() => onSelectConversation(conversation.id)}
              className={cn(
                "w-full p-4 text-left hover:bg-gray-50 transition-colors",
                currentConversationId === conversation.id && "bg-blue-50"
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <h4 className="font-medium text-sm text-gray-900 line-clamp-1">
                  {conversation.title}
                </h4>
                <span className="text-xs text-gray-500 flex-shrink-0">
                  {conversation.timestamp.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <p className="text-sm text-gray-600 line-clamp-2">{conversation.lastMessage}</p>
              {conversation.unread && (
                <Badge className="mt-2 bg-blue-600 hover:bg-blue-600">New</Badge>
              )}
            </button>
          ))}
          {filteredConversations.length === 0 && (
            <div className="p-8 text-center text-gray-500">
              <p className="text-sm">No conversations found</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </Card>
  );
}

// Main Home Component
export default function Home() {
  const [widgetState, setWidgetState] = useState<'closed' | 'chat' | 'history'>('closed');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [userId] = useState(() => `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);

  // Initialize with a default conversation
  useEffect(() => {
    const initialConversation: Conversation = {
      id: `conv_${Date.now()}`,
      title: 'New Conversation',
      lastMessage: 'Start a conversation...',
      timestamp: new Date(),
      messages: [],
      unread: false
    };
    setConversations([initialConversation]);
    setCurrentConversationId(initialConversation.id);
  }, []);

  const currentConversation = conversations.find(c => c.id === currentConversationId);

  const handleSendMessage = async (messageText: string) => {
    if (!currentConversation || loading) return;

    // Add user message
    const userMessage: Message = {
      id: `msg_${Date.now()}_user`,
      role: 'user',
      content: messageText,
      timestamp: new Date()
    };

    // Update conversation with user message
    setConversations(prev => prev.map(conv =>
      conv.id === currentConversationId
        ? {
            ...conv,
            messages: [...conv.messages, userMessage],
            lastMessage: messageText,
            timestamp: new Date(),
            title: conv.messages.length === 0 ? messageText.slice(0, 50) : conv.title
          }
        : conv
    ));

    setLoading(true);

    try {
      // Call agent
      const result = await callAIAgent(messageText, AGENT_ID, {
        user_id: userId,
        session_id: sessionId
      });

      if (result.success && result.response.status === 'success') {
        const agentResponse = result.response as AgentResponse;

        // Add agent message
        const agentMessage: Message = {
          id: `msg_${Date.now()}_agent`,
          role: 'agent',
          content: agentResponse.result.answer,
          timestamp: new Date(),
          sources: agentResponse.result.sources,
          followUpSuggestions: agentResponse.result.follow_up_suggestions
        };

        setConversations(prev => prev.map(conv =>
          conv.id === currentConversationId
            ? {
                ...conv,
                messages: [...conv.messages, agentMessage],
                lastMessage: agentResponse.result.answer,
                timestamp: new Date()
              }
            : conv
        ));
      } else {
        // Error handling - add error message
        const errorMessage: Message = {
          id: `msg_${Date.now()}_error`,
          role: 'agent',
          content: result.response.message || 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date()
        };

        setConversations(prev => prev.map(conv =>
          conv.id === currentConversationId
            ? { ...conv, messages: [...conv.messages, errorMessage] }
            : conv
        ));
      }
    } catch (error) {
      // Network error handling
      const errorMessage: Message = {
        id: `msg_${Date.now()}_error`,
        role: 'agent',
        content: 'Unable to connect. Please check your connection and try again.',
        timestamp: new Date()
      };

      setConversations(prev => prev.map(conv =>
        conv.id === currentConversationId
          ? { ...conv, messages: [...conv.messages, errorMessage] }
          : conv
      ));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChat = () => {
    setWidgetState('chat');
  };

  const handleCloseChat = () => {
    setWidgetState('closed');
  };

  const handleMinimize = () => {
    setWidgetState('closed');
  };

  const handleShowHistory = () => {
    setWidgetState('history');
  };

  const handleBackToChat = () => {
    setWidgetState('chat');
  };

  const handleSelectConversation = (id: string) => {
    setCurrentConversationId(id);
    setWidgetState('chat');
  };

  // Check if there are unread messages
  const hasNewMessages = conversations.some(c => c.unread);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Demo Content Area */}
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Customer Support Chat
            </h1>
            <p className="text-lg text-gray-600">
              Click the chat widget in the bottom-right corner to start a conversation
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-12">
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-lg">Features</h3>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  <li className="flex items-start gap-2">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">Real-time AI-powered responses</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">Knowledge base integration</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">Conversation history</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">Smart follow-up suggestions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-sm text-gray-700">Typing indicators</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="font-semibold text-lg">How It Works</h3>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3">
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-semibold">1</span>
                    <span className="text-sm text-gray-700">Click the chat icon to open the widget</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-semibold">2</span>
                    <span className="text-sm text-gray-700">Type your question or select a suggestion</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-semibold">3</span>
                    <span className="text-sm text-gray-700">Get instant AI-powered responses</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-semibold">4</span>
                    <span className="text-sm text-gray-700">View conversation history anytime</span>
                  </li>
                </ol>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <MessageCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-gray-900 mb-2">Try It Now!</h3>
                  <p className="text-gray-700 mb-3">
                    Our AI-powered customer support agent is ready to help you with any questions.
                    The agent uses a knowledge base to provide accurate, contextual answers.
                  </p>
                  <p className="text-sm text-gray-600 italic">
                    Note: The knowledge base is currently empty. Upload documents to enable knowledge-based responses.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Chat Widget */}
      {widgetState === 'closed' && (
        <ChatWidgetButton onClick={handleOpenChat} hasNewMessages={hasNewMessages} />
      )}

      {widgetState === 'chat' && currentConversation && (
        <ChatInterface
          onClose={handleCloseChat}
          onMinimize={handleMinimize}
          onShowHistory={handleShowHistory}
          currentConversation={currentConversation}
          onSendMessage={handleSendMessage}
        />
      )}

      {widgetState === 'history' && (
        <ChatHistoryPanel
          conversations={conversations}
          onSelectConversation={handleSelectConversation}
          onBack={handleBackToChat}
          currentConversationId={currentConversationId}
        />
      )}

      {/* Loading overlay when sending message */}
      {loading && widgetState === 'chat' && (
        <div className="fixed inset-0 z-40 pointer-events-none" />
      )}
    </div>
  );
}
