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
import { Loader2, Link } from "lucide-react";

interface JoinServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function JoinServerDialog({ open, onOpenChange }: JoinServerDialogProps) {
  const { toast } = useToast();
  const [inviteCode, setInviteCode] = useState("");

  const joinServerMutation = useMutation({
    mutationFn: async () => {
      const code = inviteCode.includes("/") 
        ? inviteCode.split("/").pop() 
        : inviteCode;
      return apiRequest("POST", `/api/invites/${code}/join`, {});
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      toast({ 
        title: "Joined server!", 
        description: `You're now a member of ${data.server?.name || "the server"}.` 
      });
      onOpenChange(false);
      setInviteCode("");
    },
    onError: () => {
      toast({ 
        title: "Failed to join server", 
        description: "The invite may be invalid or expired.",
        variant: "destructive"
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteCode.trim()) {
      joinServerMutation.mutate();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-2xl">Join a Server</DialogTitle>
          <DialogDescription className="text-center">
            Enter an invite below to join an existing server
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="inviteCode">Invite Link</Label>
            <div className="relative">
              <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="inviteCode"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="https://overli.app/invite/abc123"
                className="pl-10"
                required
                data-testid="input-invite-code"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Invites look like: overli.app/invite/abc123 or just abc123
            </p>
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
              disabled={!inviteCode.trim() || joinServerMutation.isPending}
              data-testid="button-join-server-submit"
            >
              {joinServerMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Joining...
                </>
              ) : (
                "Join Server"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
