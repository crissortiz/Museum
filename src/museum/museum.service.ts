import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MuseumEntity } from './museum.entity';
import { BusinessLogicException, BusinessError } from '../shared/errors/business-errors';

@Injectable()
export class MuseumService {

    constructor(
        @InjectRepository(MuseumEntity)
        private readonly museumRepository: Repository<MuseumEntity>
    ) { }

    async findAll(city?, name?, foundedBefore?, page: number = 1, limit: number = 10): Promise<any> {

        const query = this.museumRepository.createQueryBuilder('museum')

        if (city) {
            query.andWhere('LOWER(museum.city) LIKE LOWER(:city)', { city: `%${city}%` });
        }

        if (name) {
            query.andWhere('LOWER(museum.name) LIKE LOWER(:name)', { name: `%${name}%` });
        }

        if (foundedBefore) {
            query.andWhere('museum.foundedBefore <= :year', { year: foundedBefore });
        }

        query.skip((page - 1) * limit);
        query.take(limit);

        const [items, total] = await query.getManyAndCount();

        return {
            data: items,
            meta: {
                totalItems: total,
                itemCount: items.length,
                itemsPerPage: limit,
                totalPages: Math.ceil(total / limit),
                currentPage: page
            }
        };

    }

    async findOne(id: string): Promise<MuseumEntity> {

        const museum: MuseumEntity | null = await this.museumRepository.findOne({ where: { id }, relations: ["artworks", "exhibitions"] })
        if (!museum)
            throw new BusinessLogicException("The museum with the given id was not found", BusinessError.NOT_FOUND)

        return museum
    }

    async create(museum: MuseumEntity): Promise<MuseumEntity> {
        return await this.museumRepository.save(museum);
    }

    async update(id: string, museum: MuseumEntity): Promise<MuseumEntity> {
        const persistedMuseum: MuseumEntity | null = await this.museumRepository.findOne({ where: { id } });
        if (!persistedMuseum)
            throw new BusinessLogicException("The museum with the given id was not found", BusinessError.NOT_FOUND);

        return await this.museumRepository.save({ ...persistedMuseum, ...museum });
    }

    async delete(id: string) {
        const museum: MuseumEntity | null = await this.museumRepository.findOne({ where: { id } });
        if (!museum)
            throw new BusinessLogicException("The museum with the given id was not found", BusinessError.NOT_FOUND);

        await this.museumRepository.remove(museum);
    }

}
