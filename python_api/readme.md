


# create a register_users table in postgress

CREATE TABLE IF NOT EXISTS register_users (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    organization_id VARCHAR(50),
    db_type VARCHAR(50) NOT NULL,
    mongo_url TEXT,
    host TEXT,
    database_name VARCHAR(255),
    username VARCHAR(255),
    password TEXT,
    tables JSONB,      
    metadata JSONB, 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	name VARCHAR(50),
	port INTEGER
);

 