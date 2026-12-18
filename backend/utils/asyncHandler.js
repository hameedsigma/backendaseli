// utils/asyncHandler.js — wrap async route handlers so rejections
// reach the central error handler.

export default function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
