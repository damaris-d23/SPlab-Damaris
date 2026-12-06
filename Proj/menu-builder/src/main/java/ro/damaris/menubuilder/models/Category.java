package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.NoArgsConstructor;
import ro.damaris.menubuilder.visitors.MenuVisitor;

@Entity
@NoArgsConstructor
public class Category extends MenuSection {

    public Category(String name) {
        super(name);
    }

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
