import type { Request, Response } from 'express';
import type { UserService } from '../services/user.service';
import type { UserIdParams } from '../validators/user.validator';

export class UserController {
  constructor(private readonly userService: UserService) {}

  getUserChats = async (req: Request, res: Response): Promise<void> => {
    const { userId } = req.params as UserIdParams;
    const result = await this.userService.getUserChats(userId);

    res.status(200).json(result);
  };
}
