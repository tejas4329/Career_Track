import jwt from 'jsonwebtoken';

const generateToken = (res, userId, tokenVersion = 0) => {
  const normalizedVersion =
    typeof tokenVersion === 'number' && Number.isInteger(tokenVersion) && tokenVersion >= 0
      ? tokenVersion
      : 0;

  const token = jwt.sign(
    { id: userId, tokenVersion: normalizedVersion },
    process.env.JWT_SECRET,
    {
      expiresIn: '7d',
    }
  );

  const isProd = process.env.NODE_ENV === 'production';

  res.cookie('token', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return token;
};

export default generateToken;
