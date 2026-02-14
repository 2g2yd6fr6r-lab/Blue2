'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { X, Plus, Tags } from 'lucide-react';

interface Tag {
  id: string;
  name: string;
  color: string;
}

interface TagEditorProps {
  assetId: string;
  initialTags: Tag[];
  canEdit?: boolean;
}

export function TagEditor({ assetId, initialTags, canEdit = true }: TagEditorProps) {
  const router = useRouter();
  const [tags, setTags] = useState<Tag[]>(initialTags);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchAllTags();
    }
  }, [isOpen]);

  async function fetchAllTags() {
    try {
      const response = await fetch('/api/tags');
      if (response.ok) {
        const data = await response.json();
        setAllTags(data);
      }
    } catch (error) {
      console.error('Error fetching tags:', error);
    }
  }

  async function addTag(tagId: string) {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/assets/${assetId}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tagId }),
      });

      if (response.ok) {
        const tag = await response.json();
        setTags((prev) => [...prev, tag]);
        router.refresh();
      }
    } catch (error) {
      console.error('Error adding tag:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function removeTag(tagId: string) {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/assets/${assetId}/tags?tagId=${tagId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setTags((prev) => prev.filter((t) => t.id !== tagId));
        router.refresh();
      }
    } catch (error) {
      console.error('Error removing tag:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function createAndAddTag() {
    if (!newTagName.trim()) return;

    setIsLoading(true);
    try {
      // First create the tag
      const createResponse = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTagName.trim() }),
      });

      if (createResponse.ok) {
        const newTag = await createResponse.json();
        // Then add it to the asset
        await addTag(newTag.id);
        setNewTagName('');
        fetchAllTags();
      }
    } catch (error) {
      console.error('Error creating tag:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const availableTags = allTags.filter(
    (t) => !tags.some((existingTag) => existingTag.id === t.id)
  );

  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <Badge
          key={tag.id}
          variant="secondary"
          className="text-xs"
          style={{ backgroundColor: tag.color + '20', borderColor: tag.color }}
        >
          {tag.name}
          {canEdit && (
            <button
              onClick={() => removeTag(tag.id)}
              className="ml-1 hover:text-destructive"
              disabled={isLoading}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </Badge>
      ))}

      {canEdit && (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" className="h-6 px-2">
              <Tags className="h-3 w-3 mr-1" />
              <Plus className="h-3 w-3" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2" align="start">
            <div className="space-y-2">
              <div className="flex gap-1">
                <Input
                  placeholder="New tag..."
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      createAndAddTag();
                    }
                  }}
                  className="h-8 text-sm"
                />
                <Button
                  size="sm"
                  className="h-8"
                  onClick={createAndAddTag}
                  disabled={isLoading || !newTagName.trim()}
                >
                  Add
                </Button>
              </div>

              {availableTags.length > 0 && (
                <div className="border-t pt-2">
                  <p className="text-xs text-muted-foreground mb-1">Existing tags:</p>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                    {availableTags.map((tag) => (
                      <Badge
                        key={tag.id}
                        variant="outline"
                        className="cursor-pointer hover:bg-accent text-xs"
                        style={{ borderColor: tag.color }}
                        onClick={() => addTag(tag.id)}
                      >
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
