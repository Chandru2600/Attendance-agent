import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { AuthService } from '../services/auth.service';

export class AuthController {
  public static async register(req: AuthenticatedRequest, res: Response) {
    try {
      const result = await AuthService.register(req.body);
      return res.status(201).json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Registration failed.' });
    }
  }

  public static async login(req: AuthenticatedRequest, res: Response) {
    try {
      const result = await AuthService.login(req.body);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(401).json({ error: err.message || 'Login failed.' });
    }
  }

  public static async me(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const user = await AuthService.getUserById(req.user.id);
      return res.status(200).json({ user });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  public static async updateProfile(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const result = await AuthService.updateProfile(req.user.id, req.body);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to update profile' });
    }
  }

  public static async resetPassword(req: AuthenticatedRequest, res: Response) {
    try {
      const result = await AuthService.resetPassword(req.body);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to reset password' });
    }
  }

  public static async changePassword(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const result = await AuthService.changePassword(req.user.id, req.body);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to change password' });
    }
  }

  public static async deleteProfile(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const result = await AuthService.deleteProfile(req.user.id);
      return res.status(200).json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to delete profile' });
    }
  }
}
