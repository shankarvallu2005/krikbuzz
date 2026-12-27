import { UserModel, type UserDocument, type UserRole } from '../models/User';

export async function findUserByEmail(
  email: string,
  includePassword = false,
): Promise<UserDocument | null> {
  const query = UserModel.findOne({ email: email.toLowerCase().trim() });
  return includePassword ? query.select('+passwordHash').exec() : query.exec();
}

export async function createUser(data: {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}): Promise<UserDocument> {
  return UserModel.create(data);
}
