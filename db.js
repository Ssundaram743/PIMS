require("dotenv").config();
const oracledb = require("oracledb");

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Create pool asynchronously
const initializePool = async () => {
  try {
    const createdPool = await oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECTION_STRING,
      poolMin: parseInt(process.env.DB_POOL_MIN) || 5,
      poolMax: parseInt(process.env.DB_POOL_MAX) || 20,
      poolIncrement: parseInt(process.env.DB_POOL_INCREMENT) || 2
    });
    console.log("✓ Database pool created successfully");
    return createdPool;
  } catch (err) {
    console.error("✗ Error creating database pool:", err.message);
    throw err;
  }
};

// Export promise that resolves to pool
module.exports = initializePool();