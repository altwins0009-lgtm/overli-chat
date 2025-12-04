import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Camera, 
  Loader2, 
  Settings, 
  Users, 
  Shield, 
  Hash,
  Trash2,
  AlertTriangle
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Server } from "@shared/schema";

interface ServerSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: Server;
}

export function ServerSettingsDialog({ 
  open, 
  onOpenChange,
  server 
}: ServerSettingsDialogProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [name, setName] = useState(server.name);
  const [description, setDescription] = useState(server.description || "");
  const [iconUrl, setIconUrl] = useState(server.iconUrl || "");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const updateServerMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", `/api/servers/${server.id}`, { 
        name, 
        description: description || undefined,
        iconUrl: iconUrl || undefined 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      toast({ title: "Server updated!" });
    },
    onError: () => {
      toast({ 
        title: "Failed to update server", 
        description: "Please try again.",
        variant: "destructive"
      });
    },
  });

  const deleteServerMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", `/api/servers/${server.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/servers"] });
      toast({ title: "Server deleted" });
      onOpenChange(false);
    },
    onError: () => {
      toast({ 
        title: "Failed to delete server", 
        description: "Please try again.",
        variant: "destructive"
      });
    },
  });

  const handleSave = () => {
    updateServerMutation.mutate();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Server Settings</DialogTitle>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex gap-4">
            <TabsList className="flex-col h-auto w-40 bg-transparent p-0 justify-start">
              <TabsTrigger 
                value="overview" 
                className="w-full justify-start gap-2 data-[state=active]:bg-accent"
              >
                <Settings className="w-4 h-4" />
                Overview
              </TabsTrigger>
              <TabsTrigger 
                value="roles" 
                className="w-full justify-start gap-2 data-[state=active]:bg-accent"
              >
                <Shield className="w-4 h-4" />
                Roles
              </TabsTrigger>
              <TabsTrigger 
                value="members" 
                className="w-full justify-start gap-2 data-[state=active]:bg-accent"
              >
                <Users className="w-4 h-4" />
                Members
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 min-w-0">
              <ScrollArea className="h-[400px] pr-4">
                <TabsContent value="overview" className="m-0 space-y-6">
                  {/* Server icon */}
                  <div className="flex items-center gap-4">
                    <div className="relative group cursor-pointer">
                      <Avatar className="w-20 h-20">
                        <AvatarImage src={iconUrl} />
                        <AvatarFallback className="bg-accent text-2xl font-semibold">
                          {name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                        <Camera className="w-6 h-6 text-white" />
                      </div>
                    </div>
                    <div className="flex-1 space-y-2">
                      <Label>Icon URL</Label>
                      <Input
                        value={iconUrl}
                        onChange={(e) => setIconUrl(e.target.value)}
                        placeholder="https://example.com/icon.png"
                      />
                    </div>
                  </div>

                  {/* Server name */}
                  <div className="space-y-2">
                    <Label>Server Name</Label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      data-testid="input-edit-server-name"
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What's your server about?"
                      rows={3}
                    />
                  </div>

                  <Button 
                    onClick={handleSave}
                    disabled={updateServerMutation.isPending}
                  >
                    {updateServerMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>

                  {/* Danger zone */}
                  <div className="pt-6 border-t border-border">
                    <h3 className="text-lg font-semibold text-destructive mb-4">
                      Danger Zone
                    </h3>
                    <Button
                      variant="destructive"
                      onClick={() => setShowDeleteConfirm(true)}
                      data-testid="button-delete-server"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Server
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="roles" className="m-0">
                  <div className="text-center py-8 text-muted-foreground">
                    <Shield className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p>Role management coming soon</p>
                  </div>
                </TabsContent>

                <TabsContent value="members" className="m-0">
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p>Member management coming soon</p>
                  </div>
                </TabsContent>
              </ScrollArea>
            </div>
          </Tabs>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Delete Server
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{server.name}</strong>? 
              This action cannot be undone. All channels and messages will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteServerMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteServerMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete Server"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
