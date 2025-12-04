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
import { Loader2, UserPlus } from "lucide-react";

interface AddFriendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddFriendDialog({ open, onOpenChange }: AddFriendDialogProps) {
  const { toast } = useToast();
  const [username, setUsername] = useState("");

  const addFriendMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/friends", { username });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
      toast({ 
        title: "Friend request sent!", 
        description: `A friend request has been sent to ${username}.`
      });
      onOpenChange(false);
      setUsername("");
    },
    onError: () => {
      toast({ 
        title: "Failed to send friend request", 
        description: "User not found or request already sent.",
        variant: "destructive"
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      addFriendMutation.mutate();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-2xl">Add Friend</DialogTitle>
          <DialogDescription className="text-center">
            You can add friends with their Overli username
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <div className="relative">
              <UserPlus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter a username"
                className="pl-10"
                required
                data-testid="input-friend-username"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Example: CoolUser123
            </p>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!username.trim() || addFriendMutation.isPending}
            data-testid="button-send-friend-request"
          >
            {addFriendMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              "Send Friend Request"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
