"""
tracking_module/db/mongo_client.py

MongoDB read/write client for CityTrack tracking module.

Collections:
  - tracklets          : Per-camera, per-frame track records (time-series)
  - global_trajectories: One document per global vehicle (upserted)
  - cameras            : Camera metadata and topology

All writes are best-effort; failures are logged but do not crash the pipeline.
"""

from __future__ import annotations

import logging
import time
from typing import Optional

import pymongo
from pymongo import MongoClient, UpdateOne
from pymongo.errors import BulkWriteError, ConnectionFailure

log = logging.getLogger(__name__)


class TrackingMongoClient:
    """
    Thread-safe MongoDB client for the tracking module.

    Parameters
    ----------
    uri        : MongoDB connection string.
    database   : Database name.
    collections: Dict with keys 'tracklets', 'global_trajectories', 'cameras'.
    """

    def __init__(
        self,
        uri: str = "mongodb://localhost:27017",
        database: str = "citytrack",
        collections: Optional[dict] = None,
    ):
        self.uri = uri
        self.database_name = database
        self.collection_names = collections or {
            "tracklets": "tracklets",
            "global_trajectories": "global_trajectories",
            "cameras": "cameras",
        }

        self._client: Optional[MongoClient] = None
        self._db = None
        self._connected = False

    # ------------------------------------------------------------------ #
    #  Connection management
    # ------------------------------------------------------------------ #

    def connect(self) -> bool:
        """
        Establish connection to MongoDB.
        Returns True on success, False on failure.
        """
        try:
            self._client = MongoClient(
                self.uri,
                serverSelectionTimeoutMS=5000,
                connectTimeoutMS=5000,
            )
            # Test connection
            self._client.admin.command("ping")
            self._db = self._client[self.database_name]
            self._ensure_indexes()
            self._connected = True
            log.info(f"[MongoDB] Connected to {self.uri}/{self.database_name}")
            return True
        except ConnectionFailure as e:
            log.error(f"[MongoDB] Connection failed: {e}")
            self._connected = False
            return False

    def disconnect(self) -> None:
        if self._client:
            self._client.close()
            self._connected = False
            log.info("[MongoDB] Disconnected")

    @property
    def is_connected(self) -> bool:
        return self._connected

    # ------------------------------------------------------------------ #
    #  Index setup
    # ------------------------------------------------------------------ #

    def _ensure_indexes(self) -> None:
        """Create indexes for efficient querying."""
        try:
            # Tracklets: query by camera + time range
            self._db[self.collection_names["tracklets"]].create_index(
                [("camera_id", pymongo.ASCENDING), ("timestamp", pymongo.DESCENDING)],
                background=True,
            )
            self._db[self.collection_names["tracklets"]].create_index(
                [("global_vehicle_id", pymongo.ASCENDING)],
                background=True,
            )

            # Global trajectories: query by plate, class, last_seen
            self._db[self.collection_names["global_trajectories"]].create_index(
                [("plate", pymongo.ASCENDING)],
                background=True,
                sparse=True,
            )
            self._db[self.collection_names["global_trajectories"]].create_index(
                [("updated_at", pymongo.DESCENDING)],
                background=True,
            )
            self._db[self.collection_names["global_trajectories"]].create_index(
                [("global_vehicle_id", pymongo.ASCENDING)],
                unique=True,
                background=True,
            )
            log.debug("[MongoDB] Indexes ensured")
        except Exception as e:
            log.warning(f"[MongoDB] Index creation failed: {e}")

    # ------------------------------------------------------------------ #
    #  Tracklet writes
    # ------------------------------------------------------------------ #

    def write_tracklet(self, tracklet_doc: dict) -> None:
        """Insert a single tracklet document."""
        if not self._connected:
            return
        try:
            self._db[self.collection_names["tracklets"]].insert_one(tracklet_doc)
        except Exception as e:
            log.warning(f"[MongoDB] tracklet write failed: {e}")

    def write_tracklets_bulk(self, tracklet_docs: list[dict]) -> None:
        """
        Bulk insert tracklet documents.
        Silently skips if not connected or list is empty.
        """
        if not self._connected or not tracklet_docs:
            return
        try:
            self._db[self.collection_names["tracklets"]].insert_many(
                tracklet_docs, ordered=False
            )
            log.debug(f"[MongoDB] Inserted {len(tracklet_docs)} tracklets")
        except Exception as e:
            log.warning(f"[MongoDB] Bulk tracklet write failed: {e}")

    # ------------------------------------------------------------------ #
    #  Global trajectory upserts
    # ------------------------------------------------------------------ #

    def upsert_trajectory(self, trajectory_doc: dict) -> None:
        """
        Upsert a global trajectory document.
        Uses global_vehicle_id as the unique key.
        """
        if not self._connected:
            return
        try:
            gid = trajectory_doc["global_vehicle_id"]
            self._db[self.collection_names["global_trajectories"]].update_one(
                {"global_vehicle_id": gid},
                {"$set": trajectory_doc},
                upsert=True,
            )
        except Exception as e:
            log.warning(f"[MongoDB] Trajectory upsert failed: {e}")

    def upsert_trajectories_bulk(self, trajectory_docs: list[dict]) -> None:
        """
        Bulk upsert global trajectory documents using update_many.
        Efficient for flushing multiple vehicles at once.
        """
        if not self._connected or not trajectory_docs:
            return
        try:
            operations = [
                UpdateOne(
                    {"global_vehicle_id": doc["global_vehicle_id"]},
                    {"$set": doc},
                    upsert=True,
                )
                for doc in trajectory_docs
            ]
            result = self._db[self.collection_names["global_trajectories"]].bulk_write(
                operations, ordered=False
            )
            log.debug(
                f"[MongoDB] Trajectories: upserted={result.upserted_count}, "
                f"modified={result.modified_count}"
            )
        except BulkWriteError as bwe:
            log.warning(f"[MongoDB] Bulk trajectory upsert partial failure: {bwe.details}")
        except Exception as e:
            log.warning(f"[MongoDB] Bulk trajectory upsert failed: {e}")

    def flush(self, trajectories) -> None:
        """
        Flush a list of GlobalTrajectory objects to MongoDB.
        Converts each to dict and bulk upserts.
        Called by TrajectoryBuilder.get_pending_writes().
        """
        if not trajectories:
            return
        docs = [t.to_dict() for t in trajectories]
        self.upsert_trajectories_bulk(docs)

    # ------------------------------------------------------------------ #
    #  Queries
    # ------------------------------------------------------------------ #

    def find_trajectory_by_plate(self, plate: str) -> Optional[dict]:
        """Retrieve a global trajectory by plate string."""
        if not self._connected:
            return None
        try:
            plate_norm = plate.upper().replace(" ", "").replace("-", "")
            return self._db[self.collection_names["global_trajectories"]].find_one(
                {"plate": plate_norm}
            )
        except Exception as e:
            log.warning(f"[MongoDB] Plate query failed: {e}")
            return None

    def find_trajectory_by_id(self, global_id: str) -> Optional[dict]:
        """Retrieve a global trajectory by global_vehicle_id."""
        if not self._connected:
            return None
        try:
            return self._db[self.collection_names["global_trajectories"]].find_one(
                {"global_vehicle_id": global_id}
            )
        except Exception as e:
            log.warning(f"[MongoDB] Global ID query failed: {e}")
            return None

    def get_active_trajectories(self, limit: int = 100) -> list[dict]:
        """Return the most recently updated active trajectories."""
        if not self._connected:
            return []
        try:
            cursor = (
                self._db[self.collection_names["global_trajectories"]]
                .find({"is_active": True})
                .sort("updated_at", pymongo.DESCENDING)
                .limit(limit)
            )
            return list(cursor)
        except Exception as e:
            log.warning(f"[MongoDB] Active trajectory query failed: {e}")
            return []

    def get_camera_stats(self, camera_id: str, since_ts: float) -> dict:
        """
        Get vehicle count and plate hit rate for a camera since a timestamp.
        Returns aggregation result.
        """
        if not self._connected:
            return {}
        try:
            pipeline = [
                {"$match": {"camera_id": camera_id, "timestamp": {"$gte": since_ts}}},
                {
                    "$group": {
                        "_id": "$camera_id",
                        "total_detections": {"$sum": 1},
                        "unique_tracks": {"$addToSet": "$local_track_id"},
                        "plate_detections": {
                            "$sum": {"$cond": [{"$ne": ["$plate", None]}, 1, 0]}
                        },
                    }
                },
            ]
            results = list(
                self._db[self.collection_names["tracklets"]].aggregate(pipeline)
            )
            return results[0] if results else {}
        except Exception as e:
            log.warning(f"[MongoDB] Camera stats query failed: {e}")
            return {}

    # ------------------------------------------------------------------ #
    #  Camera metadata
    # ------------------------------------------------------------------ #

    def upsert_camera_config(self, camera_configs: list[dict]) -> None:
        """Store or update camera metadata documents."""
        if not self._connected or not camera_configs:
            return
        try:
            ops = [
                UpdateOne(
                    {"camera_id": c["camera_id"]},
                    {"$set": c},
                    upsert=True,
                )
                for c in camera_configs
            ]
            self._db[self.collection_names["cameras"]].bulk_write(ops, ordered=False)
        except Exception as e:
            log.warning(f"[MongoDB] Camera config upsert failed: {e}")

    def __enter__(self):
        self.connect()
        return self

    def __exit__(self, *args):
        self.disconnect()
