import { create } from "zustand";
export type Announcement = {
  id: string;
  title: string;
  description?: string;
  content?: string;
  type?: string;
  image?: string;
  createdAt: string;
  updatedAt?: string;
  active?: boolean;
};
type CreateAnnouncement = Omit<Announcement, "id" | "createdAt">;
type AnnouncementsState = {
  announcements: Announcement[];
  addAnnouncement: (announcement: CreateAnnouncement) => void;
  updateAnnouncement: (id: string, data: Partial<Announcement>) => void;
  removeAnnouncement: (id: string) => void;
  deleteAnnouncement: (id: string) => void;
  toggleStatus: (id: string) => void;
  clearAnnouncements: () => void;
  setAnnouncements: (announcements: Announcement[]) => void;
};
export const useAnnouncements = create<AnnouncementsState>((set) => ({
  announcements: [],
  addAnnouncement: (announcement) =>
    set((state) => ({
      announcements: [
        ...state.announcements,
        {
          ...announcement,
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          active: announcement.active ?? true,
        },
      ],
    })),
  updateAnnouncement: (id, data) =>
    set((state) => ({
      announcements: state.announcements.map((announcement) =>
        announcement.id === id
          ? {
              ...announcement,
              ...data,
              updatedAt: new Date().toISOString(),
            }
          : announcement
      ),
    })),
  removeAnnouncement: (id) =>
    set((state) => ({
      announcements: state.announcements.filter(
        (announcement) => announcement.id !== id
      ),
    })),
  deleteAnnouncement: (id) =>
    set((state) => ({
      announcements: state.announcements.filter(
        (announcement) => announcement.id !== id
      ),
    })),
  toggleStatus: (id) =>
    set((state) => ({
      announcements: state.announcements.map((announcement) =>
        announcement.id === id
          ? {
              ...announcement,
              active: !announcement.active,
              updatedAt: new Date().toISOString(),
            }
          : announcement
      ),
    })),
  clearAnnouncements: () =>
    set({
      announcements: [],
    }),
  setAnnouncements: (announcements) =>
    set({
      announcements,
    }),
}));