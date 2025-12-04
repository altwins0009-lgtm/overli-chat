import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Hash, Volume2, Loader2, Lock, Megaphone, ScrollText } from "lucide-react";

interface CreateChannelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverId: string;
  categoryId: string | null;
}

export function CreateChannelDialog({ 
  open, 
  onOpenChange, 
  serverId,
  categoryId 
}: CreateChannelDialogProps) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [type, setType] = useState<"text" | "voice" | "announcement" | "rules">("text");
  const [isPrivate, setIsPrivate] = useState(false);

  const createChannelMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/servers/${serverId}/channels`, { 
        name: name.toLowerCase().replace(/\s+/g, "-"),
        type,
        categoryId: categoryId || undefined,
        isPrivate
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers", serverId, "channels"] });
      toast({ title: "Channel created!" });
      onOpenChange(false);
      resetForm();
    },
    onError: () => {
      toast({ 
        title: "Failed to create channel", 
        description: "Please try again.",
        variant: "destructive"
      });
    },
  });

  const resetForm = () => {
    setName("");
    setType("text");
    setIsPrivate(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      createChannelMutation.mutate();
    }
  };

  const channelPreview = name.toLowerCase().replace(/\s+/g, "-") || "new-channel";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Channel</DialogTitle>
          <DialogDescription>
            Create a new channel in your server
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Channel type */}
          <div className="space-y-3">
            <Label>Channel Type</Label>
            <RadioGroup value={type} onValueChange={(v) => setType(v as "text" | "voice" | "announcement" | "rules")}>
              <div className="flex items-center space-x-3 p-3 rounded-lg bg-accent/50 hover:bg-accent cursor-pointer">
                <RadioGroupItem value="text" id="text" />
                <Hash className="w-5 h-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="text" className="cursor-pointer font-medium">Text</Label>
                  <p className="text-xs text-muted-foreground">
                    Send messages, images, and more
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 rounded-lg bg-accent/50 hover:bg-accent cursor-pointer">
                <RadioGroupItem value="voice" id="voice" />
                <Volume2 className="w-5 h-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="voice" className="cursor-pointer font-medium">Voice</Label>
                  <p className="text-xs text-muted-foreground">
                    Hang out together with voice and video
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 rounded-lg bg-accent/50 hover:bg-accent cursor-pointer">
                <RadioGroupItem value="announcement" id="announcement" />
                <Megaphone className="w-5 h-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="announcement" className="cursor-pointer font-medium">Announcement</Label>
                  <p className="text-xs text-muted-foreground">
                    Post important updates (admin only)
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 rounded-lg bg-accent/50 hover:bg-accent cursor-pointer">
                <RadioGroupItem value="rules" id="rules" />
                <ScrollText className="w-5 h-5 text-muted-foreground" />
                <div className="flex-1">
                  <Label htmlFor="rules" className="cursor-pointer font-medium">Rules</Label>
                  <p className="text-xs text-muted-foreground">
                    Display server rules and guidelines
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          {/* Channel name */}
          <div className="space-y-2">
            <Label htmlFor="channelName">Channel Name</Label>
            <div className="relative">
              {type === "text" && (
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              )}
              {type === "voice" && (
                <Volume2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              )}
              {type === "announcement" && (
                <Megaphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              )}
              {type === "rules" && (
                <ScrollText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              )}
              <Input
                id="channelName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="new-channel"
                className="pl-10"
                required
                data-testid="input-channel-name"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Preview: {type === "text" ? "#" : ""}{channelPreview}
            </p>
          </div>

          {/* Private toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-accent/50">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-muted-foreground" />
              <div>
                <Label htmlFor="private" className="cursor-pointer font-medium">
                  Private Channel
                </Label>
                <p className="text-xs text-muted-foreground">
                  Only selected members can view
                </p>
              </div>
            </div>
            <Switch
              id="private"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!name.trim() || createChannelMutation.isPending}
              data-testid="button-create-channel-submit"
            >
              {createChannelMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Channel"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
