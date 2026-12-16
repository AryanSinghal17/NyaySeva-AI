const bcrypt = require("bcryptjs");
const User = require("../models/User");
const jwt = require("jsonwebtoken");

const { randomUUID } = require("node:crypto");
const { clearLogin } = require("../services/chatMemory");
const { readLogin, cookieOptions } = require("../services/login");
const RevokedLogin = require("../models/RevokedLogin");

const loginLifetimeSeconds = 60 * 60;

async function signup(req, res) {
  try {
    const { name, email, phone, password } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password must be provided as text.",
      });
    }
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 60 characters.",
      });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanEmail.length > 254 || !emailPattern.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    // Keep the country code and digits in one format, even for pasted numbers.
    const mobile = typeof phone === "string" ? phone.trim().replace(/[ -]/g, "") : "";
    if (!/^(?:\+91)?[6-9]\d{9}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.",
      });
    }
    const cleanPhone = mobile.startsWith("+91") ? mobile : "+91" + mobile;

    if (password.length < 8 || bcrypt.truncates(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and at most 72 bytes.",
      });
    }
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
    });

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error) {
    // The unique email index also handles two signups arriving at the same time.
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    console.error("Signup error:", error.name, error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to create your account. Please try again.",
    });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Email and password must be provided as text.",
      });
    }
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }
    if (bcrypt.truncates(password)) {
      return res.status(400).json({
        success: false,
        message: "Password cannot exceed 72 bytes.",
      });
    }
    const user = await User.findOne({
      email: cleanEmail,
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }
    const token = jwt.sign(
      { sub: user._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: loginLifetimeSeconds, jwtid: randomUUID() },
    );

    res.cookie("accessToken", token, { ...cookieOptions, maxAge: loginLifetimeSeconds * 1000 });
    return res.status(200).json({
      success: true,
      message: "Credentials verified.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
      },
    });
  } catch (error) {
    console.error("Login error:", error.name, error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to log in. Please try again.",
    });
  }
}

async function logout(req, res) {
  try {
    const login = readLogin(req.cookies?.accessToken);
    if (login) {
      await RevokedLogin.updateOne(
        { _id: login.jti },
        { $setOnInsert: { expiresAt: new Date(login.exp * 1000) } },
        { upsert: true }
      );
      clearLogin(login.jti);
    }
    res.clearCookie("accessToken", cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    console.error("Logout error:", error.name, error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again.",
    });
  }
}

module.exports = { signup, login, logout };
