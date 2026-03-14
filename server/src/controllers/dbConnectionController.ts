import axios from "axios";
import { Request, Response } from "express";
import db from "../models";

const FLASK_BASE_URL = process.env.VITE_FLASK_BASE_URL;

export const testConnection = async (req: Request, res: Response): Promise<void> => {
  try {
    const { db_type, name } = req.body;

    if (!db_type) {
      res.status(400).json({ status: false, error: "db_type is required" });
      return;
    }

    const user_id = (req.user as any).id;

    let payload: any = { db_type, user_id };
    if (name) payload.name = name;

    const { host_name, database_name, username, password, port } = req.body;

    if (!host_name || !database_name || !username || !password || !port) {
      res.status(400).json({
        status: false,
        error: "host_name, database_name, username, password, and port are required",
      });
      return;
    }

    payload = {
      ...payload,
      host_name,
      database_name,
      username,
      password,
      port,
    };

    if (!FLASK_BASE_URL) {
      res
        .status(400)
        .json({ error: "Flask base url is not provided" });
      return;
    }

    const response = await axios.post(`${FLASK_BASE_URL}/test_connection`, payload);
    res.json(response.data);
    return;
  } catch (error: any) {
    console.error(" Error in testConnection:", error.message);
    res.status(500).json({ status: false, error: error.message });
    return;
  }
};


export const registerDB = async (req: Request, res: Response): Promise<void> => {
  try {
    const { db_type, object, name, currency } = req.body;

    if (!db_type || !object) {
      res.status(400).json({ status: false, error: "db_type and object are required" });
      return;
    }

    const user_id = (req.user as any).id;

    let payload: any = {
      db_type,
      object,
      user_id: String(user_id),
    };
    if (name) {
      payload.name = name;
    }
    if (currency) {
      payload.currency = currency;
    }

    const { host_name, database_name, username, password, port, predefined_questions } = req.body;

    if (!host_name || !database_name || !username || !password || !port) {
      res.status(400).json({
        status: false,
        error: "host_name, database_name, username, password, and port are required",
      });
      return;
    }

    payload = {
      ...payload,
      host_name,
      database_name,
      username,
      password,
      port,
    };

    if (predefined_questions) {
      payload.predefined_questions = predefined_questions;
    }
    const response = await axios.post(`${FLASK_BASE_URL}/register`, payload);

    res.json(response.data);
    return;
  } catch (error: any) {
    console.error(" Error in registerDB:", error.message);
    res.status(500).json({ status: false, error: error.message });
    return;
  }
};


export const getDatabaseList = async (req: Request, res: Response): Promise<void> => {
  try {
    const { db_type } = req.body;

    if (!db_type) {
      res.status(400).json({ status: false, error: "db_type is required" });
      return;
    }

    const user_id = (req.user as any).id;

    const payload = { user_id, db_type };

    const response = await axios.post(`${FLASK_BASE_URL}/get_database_list`, payload);

    // Augment with selection info from our DB without altering Flask storage
    try {
      const selected = await db.registerUser.findOne({
        where: ({ user_id, is_selected: true } as any),
        raw: true,
      });

      if (selected && response.data?.databases && Array.isArray(response.data.databases)) {
        const withSelection = response.data.databases.map((d: any) => {
          const isSelected =
            (selected as any).db_type === db_type &&
            ((d.credentials?.database_name && d.credentials.database_name === (selected as any).database_name) ||
              (d.database_name && d.database_name === (selected as any).database_name));
          return { ...d, is_selected: Boolean(isSelected) };
        });
        res.json({ ...response.data, databases: withSelection });
        return;
      }
    } catch (e) {
      // If any error occurs during augmentation, fall back to original response
    }

    res.json(response.data);
    return;
  } catch (error: any) {
    console.error("Error in getDatabaseList:", error.message);
    res.status(500).json({ status: false, error: error.message });
    return;
  }
};

export const updateDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const { db_type, object, database_name, name, currency, predefined_questions } = req.body;

    if (!db_type || !object || !database_name) {
      res.status(400).json({ status: false, error: "db_type, object, and database_name are required" });
      return;
    }

    const user_id = (req.user as any).id;
    if (!user_id) {
      res.status(401).json({ status: false, error: "User not authenticated" });
      return;
    }

    let payload: any = {
      db_type,
      object,
      database_name,
      user_id: String(user_id)
    };


    if (name) {
      payload.name = name;
    }

    if (currency) {
      payload.currency = currency;
    }


    const { host_name, username, password, port } = req.body;

    if (!host_name || !username || !password || !port) {
      res.status(400).json({
        status: false,
        error: "host_name, username, password, and port are required",
      });
      return;
    }

    payload = {
      ...payload,
      host_name,
      username,
      password,
      port,
    };

    if (predefined_questions !== undefined) {
      payload.predefined_questions = predefined_questions;
    }

    const response = await axios.patch(`${FLASK_BASE_URL}/update`, payload);

    res.json(response.data);
    return;
  } catch (error: any) {
    console.error(" Error in updateDB:", error.message);
    res.status(500).json({ status: false, error: error.message });
    return;
  }
};

export const deleteDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const { db_type, database_name } = req.body;

    if (!db_type || !database_name) {
      res.status(400).json({ status: false, error: "db_type and database_name are required" });
      return;
    }

    const user_id = (req.user as any).id;
    if (!user_id) {
      res.status(401).json({ status: false, error: "User not authenticated" });
      return;
    }

    const payload = {
      user_id: String(user_id),
      db_type,
      database_name
    };

    const response = await axios.post(`${FLASK_BASE_URL}/delete_database`, payload);
    res.json(response.data);
    return;
  } catch (error: any) {
    console.error(" Error in deleteDatabase:", error.message);
    res.status(500).json({ status: false, error: error.message });
    return;
  }
};

export const selectDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const user_id = (req.user as any).id;
    const { db_type, database_name, pk_id } = req.body;

    if (!pk_id && (!db_type || !database_name)) {
      res.status(400).json({ status: false, error: "pk_id or (db_type and database_name) are required" });
      return;
    }

    await db.registerUser.update(
      ({ is_selected: false, selected_at: null } as any),
      { where: { user_id } }
    );

    let whereClause: any = { user_id };
    if (pk_id) {
      whereClause.id = pk_id;
    } else {
      whereClause.db_type = db_type;
      whereClause.database_name = database_name;
    }

    const [affected] = await db.registerUser.update(
      ({ is_selected: true, selected_at: new Date() } as any),
      { where: whereClause }
    );

    if (!affected) {
      res.status(404).json({ status: false, error: "Database connection not found" });
      return;
    }

    const selected = await db.registerUser.findOne({ where: ({ user_id, is_selected: true } as any) });
    res.json({ status: true, selected });
  } catch (error: any) {
    console.error("Error in selectDatabase:", error.message);
    res.status(500).json({ status: false, error: error.message });
  }
};

export const deselectDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const user_id = (req.user as any).id;
    await db.registerUser.update(
      ({ is_selected: false, selected_at: null } as any),
      { where: { user_id } }
    );
    res.json({ status: true });
  } catch (error: any) {
    console.error("Error in deselectDatabase:", error.message);
    res.status(500).json({ status: false, error: error.message });
  }
};

export const getSelectedDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const user_id = (req.user as any).id;
    const selected = await db.registerUser.findOne({ where: ({ user_id, is_selected: true } as any) });
    res.json({ status: true, selected });
  } catch (error: any) {
    console.error("Error in getSelectedDatabase:", error.message);
    res.status(500).json({ status: false, error: error.message });
  }
};
