import { randomUUID } from "node:crypto";
import type { Database, ProjectRecord } from "../core/database";
import { HttpError } from "../core/http";
import type { ProjectInfo, Analysis, ProjectStats } from "../../lib/projects";

type Contents = ProjectInfo & ProjectStats & { message: string; review: Analysis | null };
type Changes = Partial<
  Contents & Pick<ProjectRecord, "archived" | "notification" | "history" | "share" | "proposal">
>;
export function projectNotice(kind: NonNullable<ProjectRecord["notification"]>["kind"]) {
  return { id: randomUUID(), date: new Date(), read: false, kind };
}
function requestNotice(data: Contents) {
  return projectNotice(!data.review ? "draft" : data.review.mode === "Partial" ? "partial" : "review");
}
function publicProject<
  T extends {
    _id: string;
    ownerId: string;
    share?: ProjectRecord["share"];
    notification?: ProjectRecord["notification"];
  },
>(record: T) {
  const { _id, ownerId, notification, share, ...rest } = record;
  return { id: _id, ...rest, shareUntil: share?.expires.toISOString() };
}
const missing = () => new HttpError(404, "This project could not be found.");
const stale = () =>
  new HttpError(409, "A newer version was saved in another tab. Reload before making further changes.");

export function projectsFor(db: Database, ownerId: string) {
  const collection = db.projects;
  async function read(_id: string, version?: number) {
    const record = await collection.findOne({ _id, ownerId });
    if (!record) throw missing();
    if (version !== undefined && record.version !== version) throw stale();
    return publicProject(record);
  }
  async function failed(id: string): Promise<never> {
    await read(id);
    throw stale();
  }
  return {
    read,
    async list(query: string, archived: boolean, page: number) {
      const size = 12;
      const term = { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
      const match = {
        ownerId,
        archived,
        ...(query ? { $or: [{ title: term }, { client: term }] } : {}),
      };
      const total = await collection.countDocuments(match);
      const pages = Math.max(1, Math.ceil(total / size));
      page = Math.min(pages, page);
      const records = await collection
        .find(match, { projection: { review: 0, message: 0, history: 0, proposal: 0, share: 0 } })
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * size)
        .limit(size)
        .toArray();
      return { items: records.map(publicProject), page, pages, total };
    },
    async create(data: Contents) {
      const now = new Date();
      const record: ProjectRecord = {
        ...data,
        _id: randomUUID(),
        ownerId,
        createdAt: now,
        updatedAt: now,
        version: 1,
        archived: false,
        notification: requestNotice(data),
      };
      await collection.insertOne(record);
      return publicProject(record);
    },
    async update(_id: string, version: number, patch: Changes) {
      const result = await collection.findOneAndUpdate(
        { _id, ownerId, version },
        {
          $set: { ...patch, ...(patch.archived ? { share: null } : {}), updatedAt: new Date() },
          $inc: { version: 1 },
        },
        { returnDocument: "after" },
      );
      return result ? publicProject(result) : failed(_id);
    },
    async remove(_id: string, version: number) {
      const result = await collection.deleteOne({ _id, ownerId, version });
      if (!result.deletedCount) await failed(_id);
    },
  };
}
