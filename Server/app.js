const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

require("dotenv").config();

const authRoutes = require("./routes/auth.routes");
const codeforcesRoutes = require("./routes/codeforces.routes");
const connectDB = require("./config/database");
// const test = require('./services/test');

const app = express();
connectDB();

app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));


app.get("/", (req, res) => {
    res.send("Codeforces GitHub Sync API is running");
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/codeforces", codeforcesRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    // test();
});